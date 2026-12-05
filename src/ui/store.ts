import { ACCESSORIES, ACC_BY_ID, CRATES, CRATE_SKINS, Crate, PRESET_SKINS, RARITY_COLOR, Rarity, crateRewards, rollCrate, SKIN_BY_ID } from '../items';
import { Inventory, MIN_PRICE, MAX_PRICE, SELL_FEE } from '../inventory';
import { encodeSkin } from '../skin';
import { Preview, thumbs } from '../thumbs';
import type { Listing } from '../net';
import type { Audio } from '../audio';
import { ICONS } from './icons';
import { el, modal, $ } from './hud';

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
  teamMembers(): string[];           // names of players in your server with your team tag
  setTeam(t: string): void;
}

const coin = (n: number) => `<span class="mini-coin"></span>${n.toLocaleString()}`;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

interface Card { key: string; img: string; name: string; badge: string; rarity?: Rarity; hot?: boolean; crate?: string; select(): void; }

/** Shared layout: tab rows on top, a grid of cards on the left and a details panel on the right. */
function shell(title: string, ctx: StoreCtx, onClose?: () => void) {
  const preview = new Preview();
  const { body, card, close } = modal(title, () => { preview.dispose(); ctx.inv.onChange = prevChange; onClose?.(); }, 'store');
  const coins = el('div', 'store-coins'); card.querySelector('.modal-head')!.insertBefore(coins, card.querySelector('.close'));
  const prevChange = ctx.inv.onChange;
  const showCoins = () => { coins.innerHTML = coin(ctx.inv.coins); };
  ctx.inv.onChange = () => { prevChange?.(); showCoins(); };
  showCoins();
  body.innerHTML = `<div class="store-tabs"></div><div class="store-sub"></div><div class="store-main"><div class="store-grid"></div><div class="store-detail"><div class="sd-view"></div><div class="sd-info"></div></div></div>`;
  const view = $('.sd-view', body); view.append(preview.canvas);
  const grid = $('.store-grid', body), info = $('.sd-info', body), detail = $('.store-detail', body);
  let selected = '';

  const tabs = (row: HTMLElement, names: string[], cur: string, on: (n: string) => void) => {
    row.innerHTML = '';
    for (const n of names) { const b = el('button', 'stab' + (n === cur ? ' on' : ''), n); b.onclick = () => { ctx.audio.play('click'); on(n); }; row.append(b); }
  };
  const fill = (cards: Card[], empty: string) => {
    grid.innerHTML = '';
    if (!cards.length) { grid.innerHTML = `<div class="store-empty">${empty}</div>`; detail.classList.add('blank'); info.innerHTML = ''; return; }
    detail.classList.remove('blank');
    for (const c of cards) {
      const d = el('button', 'scard' + (c.hot ? ' hot' : '') + (c.key === selected ? ' on' : ''));
      if (c.rarity) d.style.setProperty('--rar', RARITY_COLOR[c.rarity]);
      d.innerHTML = (c.crate ? `<div class="crate-ico" style="--cc:${c.crate}"><i></i></div>` : `<img alt="" src="${c.img}">`) + `<span class="sc-name">${esc(c.name)}</span><span class="sc-badge">${c.badge}</span>`;
      d.onclick = () => { ctx.audio.play('click'); selected = c.key; grid.querySelectorAll('.scard').forEach((x) => x.classList.remove('on')); d.classList.add('on'); c.select(); };
      grid.append(d);
    }
    (cards.find((c) => c.key === selected) ?? cards[0]).select();
    selected = (cards.find((c) => c.key === selected) ?? cards[0]).key;
    grid.querySelectorAll('.scard')[cards.findIndex((c) => c.key === selected)]?.classList.add('on');
  };
  const detailHtml = (name: string, rarity: Rarity | undefined, status: string, extra = '') => {
    info.innerHTML = `<h3>${esc(name)}</h3>${rarity ? `<span class="rar" style="--rar:${RARITY_COLOR[rarity]}">${rarity}</span>` : ''}<div class="sd-status">${status}</div>${extra}<div class="sd-actions"></div>`;
    return $('.sd-actions', info);
  };
  const action = (row: HTMLElement, html: string, cls: string, fn: () => void, disabled = false, title = '') => {
    const b = el('button', 'hb sbtn ' + cls, html); b.disabled = disabled; if (title) b.title = title;
    b.onclick = () => { if (!b.disabled) { ctx.audio.play('click'); fn(); } }; row.append(b); return b;
  };
  return { body, close, preview, tabs, fill, detailHtml, action, info, view, sub: $('.store-sub', body), top: $('.store-tabs', body), setSel: (k: string) => { selected = k; } };
}

// ======================= BAG =======================
export function openBag(ctx: StoreCtx, startTab = 'Skins') {
  const inv = ctx.inv;
  const s = shell('BAG', ctx);
  let tab = startTab;
  const render = () => {
    s.tabs(s.top, ['Skins', 'Accessories', 'Team'], tab, (t) => { tab = t; render(); });
    s.sub.innerHTML = '';
    s.body.classList.toggle('team-mode', tab === 'Team');
    if (tab === 'Skins') skins(); else if (tab === 'Accessories') accs(); else team();
  };

  const skins = () => s.fill(inv.skins.map((k) => ({
    key: k.uid, img: thumbs.skin(k.data), name: k.name,
    badge: k.price ? `${ICONS.tag} ${k.price}` : inv.equipped === k.uid ? 'Equipped' : 'Owned',
    select: () => skinDetail(k.uid),
  })), 'No skins');

  const skinDetail = (uid: string, selling = false, confirmDelete = false) => {
    const k = inv.find(uid); if (!k) return render();
    s.preview.showSkin(k.data, inv.equipped === uid ? inv.accIds() : []);
    const status = k.price ? `On sale for ${coin(k.price)} · ${ICONS.heart}<b>${k.likes?.length ?? 0}</b>` : inv.equipped === uid ? 'Equipped' : 'Owned';
    const row = s.detailHtml(k.name, undefined, status);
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
    if (k.price) {
      s.action(row, 'Stop selling', 'ghost', () => { inv.unlist(uid); ctx.publishMarket(); skins(); });
      return;
    }
    if (inv.equipped !== uid) s.action(row, 'Equip', 'go', () => { inv.equip(uid); ctx.applyLook(); ctx.audio.play('pop'); skins(); });
    s.action(row, ICONS.pencil, 'icon', () => { s.close(); ctx.editSkin(uid); }, false, 'Edit in the Editor');
    s.action(row, ICONS.tag, 'icon', () => skinDetail(uid, true), !inv.canList(uid), inv.canList(uid) ? 'Sell' : 'You can’t sell your equipped skin or your last skin');
    const del = s.action(row, confirmDelete ? 'Delete?' : ICONS.trash, 'icon danger' + (confirmDelete ? ' wide' : ''), () => {
      if (!confirmDelete) return skinDetail(uid, false, true);
      if (inv.deleteSkin(uid)) { ctx.applyLook(); ctx.audio.play('close'); ctx.toast('Skin deleted'); s.setSel(''); skins(); }
    }, !inv.canDelete(uid), inv.canDelete(uid) ? 'Delete' : 'You can’t delete your last skin');
    if (!inv.canDelete(uid)) del.classList.add('off');
  };

  const accs = () => s.fill(inv.acc.map((id) => {
    const a = ACC_BY_ID.get(id)!;
    return { key: id, img: thumbs.accessory(id), name: a.name, rarity: a.rarity, badge: inv.accOn[a.slot] === id ? 'Equipped' : 'Owned', select: () => accDetail(id) };
  }), 'No accessories yet.<br>Get some in the Shop or from Crates!');

  const accDetail = (id: string) => {
    const a = ACC_BY_ID.get(id)!; const on = inv.accOn[a.slot] === id;
    s.preview.showSkin(inv.current.data, [...inv.accIds().filter((x) => ACC_BY_ID.get(x)!.slot !== a.slot), id]);
    const row = s.detailHtml(a.name, a.rarity, `${on ? 'Equipped' : 'Owned'} · ${a.slot} slot`);
    s.action(row, on ? 'Take off' : 'Equip', on ? 'ghost' : 'go', () => { inv.toggleAcc(id); ctx.applyLook(); ctx.audio.play('pop'); accs(); });
  };

  const team = () => {
    s.fill([], '');
    const g = $('.store-grid', s.body);
    g.innerHTML = `<div class="team-panel"><p>Pick a team tag (up to 6 letters or digits). It shows before your name, and players in your server with the same tag are your team.</p>
      <div class="team-row"><input id="team-tag" maxlength="6" autocapitalize="characters" placeholder="TAG"><button class="hb sbtn go t-join">Join / Create</button><button class="hb sbtn ghost t-leave">Leave</button></div>
      <h4>Members</h4><ul class="team-list"></ul></div>`;
    const inp = $<HTMLInputElement>('#team-tag', g); inp.value = inv.team;
    const list = () => {
      const ul = $('.team-list', g); ul.innerHTML = '';
      if (!inv.team) { ul.innerHTML = '<li class="muted">You are not in a team.</li>'; return; }
      const names = ['You', ...ctx.teamMembers()];
      for (const n of names) { const li = el('li'); li.textContent = `[${inv.team}] ${n}`; ul.append(li); }
      if (names.length === 1) { const li = el('li', 'muted'); li.textContent = ctx.online() ? 'Nobody else in your server has this tag yet.' : 'Go online to team up with other players.'; ul.append(li); }
    };
    $('.t-join', g).onclick = () => { const t = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (!t) return ctx.toast('Type a team tag first'); ctx.setTeam(t); inp.value = inv.team; list(); ctx.audio.play('pop'); };
    $('.t-leave', g).onclick = () => { ctx.setTeam(''); inp.value = ''; list(); };
    list();
  };
  render();
}

// ======================= SHOP =======================
export function openShop(ctx: StoreCtx, startTab = 'Skins') {
  const inv = ctx.inv;
  const s = shell('SHOP', ctx);
  let tab = startTab, skinTab = 'Presets';
  const render = () => {
    s.tabs(s.top, ['Skins', 'Accessories', 'Crates'], tab, (t) => { tab = t; s.setSel(''); render(); });
    s.sub.innerHTML = '';
    s.body.classList.remove('team-mode');
    if (tab === 'Skins') { s.tabs(s.sub, ['Presets', 'Public'], skinTab, (t) => { skinTab = t; s.setSel(''); render(); }); skinTab === 'Presets' ? presets() : publicSkins(); }
    else if (tab === 'Accessories') accs(); else crates();
  };

  const presets = () => s.fill(PRESET_SKINS.map((p) => {
    const data = encodeSkin(p.make());
    return { key: p.id, img: thumbs.skin(data), name: p.name, badge: inv.ownsCatalog(p.id) ? 'Owned' : 'FREE', select: () => {
      s.preview.showSkin(data);
      const owned = inv.ownsCatalog(p.id);
      const row = s.detailHtml(p.name, undefined, owned ? 'Owned' : 'Free');
      s.action(row, owned ? 'Owned' : 'Get for free', 'go', () => { inv.addSkin(p.name, data, p.id); ctx.audio.play('coin'); ctx.toast(`${p.name} added to your Bag`); presets(); }, owned);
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
      key: seller.pid + l.lid, img: thumbs.skin(l.skin), name: l.name, hot: top > 0 && l.likes === top,
      badge: `${coin(l.price)} <i class="likes">${ICONS.heart}${l.likes}</i>`,
      select: () => {
        s.preview.showSkin(l.skin);
        const row = s.detailHtml(l.name, undefined, `${mine ? 'Your listing' : 'Sold by ' + esc(seller.name)} · ${coin(l.price)} · ${ICONS.heart}<b>${l.likes}</b>`);
        if (mine) { s.action(row, 'Manage in Bag', 'ghost', () => { s.close(); openBag(ctx); }); return; }
        s.action(row, `Buy ${coin(l.price)}`, 'go', () => ctx.buy(seller, l), inv.coins < l.price, inv.coins < l.price ? 'Not enough coins' : '');
        const on = ctx.liked(seller, l);
        s.action(row, `${ICONS.heart}${on ? ' Liked' : ' Like'}`, 'like' + (on ? ' on' : ''), () => { ctx.like(seller, l, !on); setTimeout(publicSkins, 400); });
      },
    })), ctx.online() ? 'Nobody in your server is selling skins right now.<br>Put one of yours on sale from your Bag!' : 'Public skins come from players in your server.<br>You’re offline right now — open Settings to join a server.');
  };

  const accs = () => s.fill(ACCESSORIES.filter((a) => !a.crateOnly).map((a) => ({
    key: a.id, img: thumbs.accessory(a.id), name: a.name, rarity: a.rarity, badge: inv.acc.includes(a.id) ? 'Owned' : coin(a.price),
    select: () => {
      s.preview.showSkin(inv.current.data, [...inv.accIds().filter((x) => ACC_BY_ID.get(x)!.slot !== a.slot), a.id]);
      const owned = inv.acc.includes(a.id);
      const row = s.detailHtml(a.name, a.rarity, owned ? 'Owned' : `${coin(a.price)} · ${a.slot} slot`);
      s.action(row, owned ? 'Owned' : `Buy ${coin(a.price)}`, 'go', () => {
        if (inv.buyAcc(a.id, a.price)) { ctx.audio.play('coin'); ctx.toast(`${a.name} added to your Bag`); accs(); } else { ctx.audio.play('error'); ctx.toast('Not enough coins'); }
      }, owned || inv.coins < a.price);
    },
  })), '');

  const crates = () => s.fill(CRATES.map((c) => ({
    key: c.id, img: '', crate: c.color, name: c.name, badge: coin(c.price), select: () => {
      s.preview.showSkin(inv.current.data, inv.accIds());
      const odds = (Object.entries(c.odds) as [Rarity, number][]).filter(([, v]) => v > 0).map(([r, v]) => `<span class="rar" style="--rar:${RARITY_COLOR[r]}">${r} ${v}%</span>`).join(' ');
      const pool = crateRewards().filter((x) => c.odds[x.rarity] > 0).map((x) => `<li style="--rar:${RARITY_COLOR[x.rarity]}">${esc(x.name)}</li>`).join('');
      const row = s.detailHtml(c.name, undefined, `${coin(c.price)} · one random reward`, `<div class="odds">${odds}</div><ul class="pool">${pool}</ul>`);
      s.action(row, `Open ${coin(c.price)}`, 'go', () => openCrate(ctx, c, () => crates()), inv.coins < c.price, inv.coins < c.price ? 'Not enough coins' : '');
    },
  })), '');

  render();
}

function openCrate(ctx: StoreCtx, c: Crate, after: () => void) {
  const inv = ctx.inv;
  if (!inv.spend(c.price)) { ctx.audio.play('error'); return; }
  const r = rollCrate(c);
  let dupe = false, img = '';
  if (r.kind === 'acc') { dupe = !inv.grantAcc(r.id); img = thumbs.accessory(r.id); }
  else {
    const def = SKIN_BY_ID.get(r.id) ?? CRATE_SKINS[0];
    const data = encodeSkin(def.make()); img = thumbs.skin(data);
    dupe = inv.ownsCatalog(def.id);
    if (!dupe) inv.addSkin(def.name, data, def.id);
  }
  const refund = Math.floor(c.price * 0.4);
  if (dupe) inv.earn(refund);
  const ov = el('div', 'crate-open');
  ov.innerHTML = `<div class="co-crate" style="--cc:${c.color}"><i></i></div>
    <div class="co-reward" style="--rar:${RARITY_COLOR[r.rarity]}"><div class="co-rays"></div><img alt="" src="${img}"><span class="rar" style="--rar:${RARITY_COLOR[r.rarity]}">${r.rarity}</span>
    <h3>${esc(r.name)}</h3><p>${dupe ? `Already owned · +${coin(refund)} back` : 'New! Added to your Bag'}</p><button class="hb pill-btn">Awesome!</button></div>`;
  document.getElementById('ui')!.append(ov);
  let shakes = 0;
  const rattle = setInterval(() => { ctx.audio.play('click'); if (++shakes > 6) clearInterval(rattle); }, 180);
  setTimeout(() => { ov.classList.add('reveal'); ctx.audio.play(r.rarity === 'legendary' || r.rarity === 'epic' ? 'join' : 'coin'); }, 1400);
  $('button', ov).onclick = () => { ov.classList.add('bye'); setTimeout(() => ov.remove(), 250); after(); };
}
