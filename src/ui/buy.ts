// The green "+" (top right of the lobby): a screen of real-money packs (coins, gems, Shiny unit cards, bundles).
// Payments aren't connected yet: a pack only opens a checkout once its PAY_LINKS entry is filled in (for example a
// Stripe Payment Link, or a Google Play Billing product). Until then "Buy" says purchases are coming soon.
import { modal, el } from './hud';
import { thumbs } from '../thumbs';
import { encodeSkin } from '../skin';
import { UNIT_BY_ID, shinyOf } from '../units';
import type { Audio } from '../audio';

interface Pack { id: string; name: string; price: string; tag?: string; desc: string; img: () => string; }

/** Checkout link per pack id. Empty = that pack can't be bought yet. */
export const PAY_LINKS: Record<string, string> = {};

const coinImg = (n: number) => `<span class="bp-stack coin-stack">${'<span class="coin"></span>'.repeat(n)}</span>`;
const gemImg = (n: number) => `<span class="bp-stack gem-stack">${'<span class="gem"></span>'.repeat(n)}</span>`;
const unitImg = (id: string) => { const u = shinyOf(UNIT_BY_ID.get(id)!); return `<img alt="" src="${thumbs.skin(encodeSkin(u.make()), u.acc, 160, true)}">`; };

const SECTIONS: { title: string; packs: Pack[] }[] = [
  { title: 'Coins', packs: [
    { id: 'coins_5k', name: '5,000 Coins', price: '$0.99', desc: 'A handful of coins', img: () => coinImg(1) },
    { id: 'coins_15k', name: '15,000 Coins', price: '$2.99', desc: 'A bag of coins', img: () => coinImg(2) },
    { id: 'coins_40k', name: '40,000 Coins', price: '$4.99', tag: 'Popular', desc: 'A chest of coins', img: () => coinImg(3) },
    { id: 'coins_100k', name: '100,000 Coins', price: '$9.99', tag: 'Best value', desc: 'A mountain of coins', img: () => coinImg(4) },
  ] },
  { title: 'Gems', packs: [
    { id: 'gems_100', name: '100 Gems', price: '$0.99', desc: 'A few gems', img: () => gemImg(1) },
    { id: 'gems_300', name: '300 Gems', price: '$2.99', desc: 'A pouch of gems', img: () => gemImg(2) },
    { id: 'gems_700', name: '700 Gems', price: '$4.99', tag: 'Popular', desc: 'A box of gems', img: () => gemImg(3) },
    { id: 'gems_1600', name: '1,600 Gems', price: '$9.99', tag: 'Best value', desc: 'A vault of gems', img: () => gemImg(4) },
  ] },
  { title: 'Reflective Cards', packs: [
    { id: 'shiny_rare', name: 'Reflective Rare Card', price: '$4.99', desc: 'A random Reflective Rare unit (+25 armor)', img: () => unitImg('knight') },
    { id: 'shiny_legendary', name: 'Reflective Legendary Card', price: '$9.99', tag: 'Rarest', desc: 'A random Reflective Legendary unit (+25 armor)', img: () => unitImg('angel') },
  ] },
  { title: 'Bundles', packs: [
    { id: 'starter', name: 'Starter Bundle', price: '$3.99', tag: 'One time', desc: '20,000 coins + 150 gems + a random Rare unit', img: () => coinImg(2) + gemImg(1) },
    { id: 'hero', name: 'Hero Bundle', price: '$14.99', desc: '150,000 coins + 1,000 gems + a Reflective Rare card', img: () => coinImg(3) + gemImg(2) },
  ] },
];

export function openBuy(audio: Audio, toast: (m: string) => void) {
  const { body } = modal('GET MORE', undefined, 'buy-modal');
  body.append(el('p', 'bp-note', 'Pay with card or Google Pay.'));
  for (const s of SECTIONS) {
    body.append(el('h3', 'bp-title', s.title));
    const grid = el('div', 'bp-grid');
    for (const p of s.packs) {
      const card = el('div', 'bp-card', `${p.tag ? `<em class="bp-tag">${p.tag}</em>` : ''}<div class="bp-img">${p.img()}</div><b>${p.name}</b><small>${p.desc}</small>`);
      const buy = el('button', 'hb pill-btn bp-buy', p.price);
      buy.onclick = () => {
        const link = PAY_LINKS[p.id];
        if (!link) { audio.play('error'); toast('Real-money purchases are coming soon!'); return; }
        audio.play('click'); window.open(link, '_blank');
      };
      card.append(buy); grid.append(card);
    }
    body.append(grid);
  }
}
