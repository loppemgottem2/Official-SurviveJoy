// The Level Editor (owner and admins): change any level on the map, or make a new one wherever you tap, and save it
// for everyone (see customLevels.ts). Each enemy can be any kind of unit, any strength, made a boss with any boost,
// and given its own name.
import { modal } from './hud';
import { UNIT_BY_ID } from '../units';
import { Level } from '../rpgmap';
import { teamPower } from '../teamSim';
import { publishLevel } from '../admin';
import { LevelData, dataOf, THEMES, MAX_FOES, MAX_K, MAX_BOSS, CUSTOM_BASE, nextCustomId } from '../customLevels';
import type { Audio } from '../audio';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const KINDS = [...UNIT_BY_ID.values()].filter((u) => !u.shiny);

/** Opens the editor for a level on the map, or (with `at`) for a new level at that spot. */
export function openLevelEditor(audio: Audio, l: Level | null, at?: { x: number; y: number }) {
  const id = l ? l.id : nextCustomId(), isNew = !l, custom = id >= CUSTOM_BASE;
  const d: LevelData = l ? dataOf(l) : { n: 'My Level', e: [['peasant', 1, 1, '', 1]], r: 50, g: 0, x: Math.round(at!.x * 10) / 10, y: Math.round(at!.y * 10) / 10 };
  const { body: b, close, card } = modal(isNew ? 'NEW LEVEL' : `EDIT LEVEL ${id}`, undefined, 'small admin-modal level-ed');
  const back = card.parentElement as HTMLElement; back.style.zIndex = '80'; // over the map
  const opt = (v: string, label: string, sel: boolean) => `<option value="${v}"${sel ? ' selected' : ''}>${esc(label)}</option>`;
  const row = (f: LevelData['e'][number]) => `<div class="le-foe">
      <select class="le-t">${KINDS.map((u) => opt(u.id, u.name, u.id === f[0])).join('')}</select>
      <label>Strength x<input class="le-k" type="number" inputmode="decimal" min="0.01" max="${MAX_K}" step="any" value="${f[1]}"></label>
      <label>Level x<input class="le-l" type="number" inputmode="decimal" min="0.01" max="${MAX_K}" step="any" value="${f[4] ?? 1}"></label>
      <label>Boss x<input class="le-b" type="number" inputmode="decimal" min="1" max="${MAX_BOSS}" step="any" value="${f[2]}"></label>
      <input class="le-n" placeholder="Name (optional)" maxlength="30" value="${esc(f[3])}">
      <button class="hb pill-btn le-del" title="Remove">✕</button></div>`;
  b.innerHTML = `<p class="ad-me">Level <b>${id}</b>${isNew ? ' · new, placed where you tapped' : custom ? ' · made in the editor' : ''}</p>
    <label class="le-f">Name<input class="le-name" maxlength="40" value="${esc(d.n)}"></label>
    <label class="le-f">Battlefield<select class="le-th">${THEMES.map((t) => opt(t, t, t === d.th)).join('')}</select></label>
    <div class="le-two"><label class="le-f">Coins<input class="le-r" type="number" inputmode="numeric" min="0" value="${d.r}"></label>
    <label class="le-f">Gems<input class="le-g" type="number" inputmode="numeric" min="0" value="${d.g}"></label></div>
    <p class="ad-sec">Enemies <span class="le-cnt"></span></p>
    <div class="le-foes">${d.e.map(row).join('')}</div>
    <button class="hb pill-btn le-add">+ Add enemy</button>
    <p class="le-est"></p>
    <div class="ad-btns le-btns"><button class="hb pill-btn le-save">Save for everyone</button>${isNew ? '' : `<button class="hb pill-btn le-reset">${custom ? 'Delete level' : 'Put back original'}</button>`}</div>
    <p class="ad-msg"></p>
    <p class="ad-note">Strength x multiplies an enemy's health, Level x its health and damage (1 = normal). Boss x makes it a boss with that boost (1 = not a boss). Saved levels spread to every player your game connects with (through servers), and from them to others.</p>`;
  const $ = <T extends HTMLElement>(s: string) => b.querySelector(s) as T;
  const foes = $('.le-foes'), msg = $('.ad-msg'), est = $('.le-est');
  const read = (): LevelData => ({
    n: $<HTMLInputElement>('.le-name').value.trim() || 'Custom Level',
    th: $<HTMLSelectElement>('.le-th').value as LevelData['th'],
    r: Math.max(0, Math.round(Number($<HTMLInputElement>('.le-r').value) || 0)), g: Math.max(0, Math.round(Number($<HTMLInputElement>('.le-g').value) || 0)),
    e: [...foes.querySelectorAll<HTMLElement>('.le-foe')].map((r) => [
      (r.querySelector('.le-t') as HTMLSelectElement).value,
      Math.min(MAX_K, Math.max(0.01, Number((r.querySelector('.le-k') as HTMLInputElement).value) || 1)),
      Math.min(MAX_BOSS, Math.max(1, Number((r.querySelector('.le-b') as HTMLInputElement).value) || 1)),
      (r.querySelector('.le-n') as HTMLInputElement).value.trim().slice(0, 30),
      Math.min(MAX_K, Math.max(0.01, Number((r.querySelector('.le-l') as HTMLInputElement).value) || 1))] as LevelData['e'][number]),
    ...(d.x !== undefined ? { x: d.x, y: d.y } : {}),
  });
  let estT = 0;
  const upd = () => {
    const n = foes.childElementCount;
    $('.le-cnt').textContent = `(${n}/${MAX_FOES})`; ($('.le-add') as HTMLButtonElement).disabled = n >= MAX_FOES;
    clearTimeout(estT); est.textContent = 'Estimated level: …';
    estT = window.setTimeout(() => { const e = read().e; est.textContent = e.length ? `Estimated level: ${teamPower(e.map(([t, k, x, , lx]) => [t, k * (lx ?? 1) ** 2, x])).toLocaleString()}` : 'Add at least one enemy.'; }, 400);
  };
  foes.addEventListener('input', upd); foes.addEventListener('change', upd);
  foes.addEventListener('click', (e) => { const x = (e.target as HTMLElement).closest('.le-del'); if (x) { x.parentElement!.remove(); upd(); } });
  $('.le-add').onclick = () => {
    if (foes.childElementCount >= MAX_FOES) return;
    const last = read().e.pop() ?? ['peasant', 1, 1, '', 1];
    foes.insertAdjacentHTML('beforeend', row([last[0], last[1], 1, '', last[4] ?? 1])); upd(); audio.play('click');
  };
  $('.le-save').onclick = () => {
    const v = read();
    if (!v.e.length) { msg.textContent = 'Add at least one enemy.'; audio.play('error'); return; }
    msg.textContent = 'Saving…';
    void publishLevel(id, JSON.stringify(v)).then((r) => { msg.textContent = r.msg; audio.play(r.ok ? 'coin' : 'error'); if (r.ok) setTimeout(close, 700); });
  };
  const reset = b.querySelector('.le-reset') as HTMLElement | null;
  let sure = false;
  if (reset) reset.onclick = () => {
    if (!sure) { sure = true; reset.textContent = 'Sure?'; return; }
    void publishLevel(id, '').then((r) => { msg.textContent = r.msg; audio.play(r.ok ? 'close' : 'error'); if (r.ok) setTimeout(close, 700); });
  };
  upd();
}
