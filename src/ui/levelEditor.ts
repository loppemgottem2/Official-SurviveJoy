// The Level Editor (owner and admins): change any level on the map, or make a new one wherever you tap, and save it
// for everyone (see customLevels.ts). Each enemy can be any kind of unit, any strength and level (higher or lower),
// made a boss with any buff, given or stripped of effects, and given its own name. A level can set its XP, be purple
// or dark purple, and be joined by trails to any other levels.
import { modal } from './hud';
import { UNIT_BY_ID } from '../units';
import { Level } from '../rpgmap';
import { teamPower } from '../teamSim';
import { publishLevel } from '../admin';
import { ABILITY_NAME } from './unitStats';
import { LevelData, LvStat, dataOf, THEMES, MAX_FOES, MAX_K, MAX_BOSS, nextCustomId, isMapLevel, freeId, lvPower, ABILITIES } from '../customLevels';
import type { Audio } from '../audio';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const KINDS = [...UNIT_BY_ID.values()].filter((u) => !u.shiny);
type Foe = LevelData['e'][number];
/** level x as typed: 3 = three times stronger, -3 = three times weaker (stored as 1/3) */
const lxShow = (lx: number) => (lx >= 1 ? +lx.toPrecision(6) : -(+(1 / lx).toPrecision(6)));
const lxRead = (v: string) => { const n = Number(v); if (!Number.isFinite(n) || n === 0 || n === 1 || n === -1) return 1; return n > 0 ? Math.min(MAX_K, n) : Math.max(1 / MAX_K, 1 / Math.min(MAX_K, -n)); };

/** Opens the editor for a level on the map, or (with `at`) for a new level at that spot. */
export function openLevelEditor(audio: Audio, l: Level | null, at?: { x: number; y: number }) {
  const isNew = !l, custom = !!l && !isMapLevel(l.id);
  let id = l ? l.id : nextCustomId();
  const d: LevelData = l ? dataOf(l) : { n: `Level ${id}`, e: [['peasant', 1, 1, '', 1, 'both', [], []]], r: 50, g: 0, x: Math.round(at!.x * 10) / 10, y: Math.round(at!.y * 10) / 10 };
  const { body: b, close, card } = modal(isNew ? 'NEW LEVEL' : `EDIT LEVEL ${id}`, undefined, 'small admin-modal level-ed');
  const back = card.parentElement as HTMLElement; back.style.zIndex = '80'; // over the map
  const opt = (v: string, label: string, sel: boolean) => `<option value="${v}"${sel ? ' selected' : ''}>${esc(label)}</option>`;
  const row = (f: Foe) => {
    const u = UNIT_BY_ID.get(f[0]), add = f[6] ?? [], rm = f[7] ?? [];
    const has = (a: string) => (u?.abilities.includes(a as never) && !rm.includes(a)) || add.includes(a);
    return `<div class="le-foe">
      <select class="le-t">${KINDS.map((k) => opt(k.id, k.name, k.id === f[0])).join('')}</select>
      <label>Health x<input class="le-k" type="number" inputmode="decimal" min="0.01" max="${MAX_K}" step="any" value="${f[1]}"></label>
      <label>Level x<input class="le-l" type="number" inputmode="decimal" step="any" value="${lxShow(f[4] ?? 1)}"></label>
      <label>Level affects<select class="le-s">${opt('both', 'Both', (f[5] ?? 'both') === 'both')}${opt('hp', 'Health', f[5] === 'hp')}${opt('atk', 'Damage', f[5] === 'atk')}</select></label>
      <label>Boss buff x<input class="le-b" type="number" inputmode="decimal" min="1" max="${MAX_BOSS}" step="any" value="${f[2]}"></label>
      <input class="le-n" placeholder="Name (optional)" maxlength="30" value="${esc(f[3])}">
      <button class="hb pill-btn le-del" title="Remove">✕</button>
      <details class="le-fx"><summary>Effects</summary><div>${ABILITIES.map((a) => `<button type="button" class="le-ab${has(a) ? ' on' : ''}" data-a="${a}">${esc(ABILITY_NAME[a])}</button>`).join('')}</div></details></div>`;
  };
  b.innerHTML = `<p class="ad-me">${isNew ? 'New level, placed where you tapped' : `Level <b>${id}</b>${custom ? ' · made in the editor' : ''}`}</p>
    ${isNew ? `<label class="le-f">Level number<input class="le-id" type="number" inputmode="numeric" min="1" max="8999" value="${id}"></label>` : ''}
    <label class="le-f">Name<input class="le-name" maxlength="40" value="${esc(d.n)}"></label>
    <div class="le-two"><label class="le-f">Battlefield<select class="le-th">${THEMES.map((t) => opt(t, t, t === d.th)).join('')}</select></label>
    <label class="le-f">Level type<select class="le-kd">${opt('', 'Normal', !d.kd)}${opt('purple', 'Purple', d.kd === 'purple')}${opt('dark', 'Dark purple', d.kd === 'dark')}</select></label></div>
    <div class="le-three"><label class="le-f">Coins<input class="le-r" type="number" inputmode="numeric" min="0" value="${d.r}"></label>
    <label class="le-f">Gems<input class="le-g" type="number" inputmode="numeric" min="0" value="${d.g}"></label>
    <label class="le-f">XP<input class="le-xp" type="number" inputmode="numeric" min="0" placeholder="auto" value="${d.xp ?? ''}"></label></div>
    <label class="le-f">Join trails to levels<input class="le-ln" inputmode="numeric" placeholder="e.g. 12, 40" value="${(d.ln ?? []).join(', ')}"></label>
    <p class="ad-sec">Enemies <span class="le-cnt"></span></p>
    <div class="le-foes">${d.e.map(row).join('')}</div>
    <button class="hb pill-btn le-add">+ Add enemy</button>
    <p class="le-est"></p>
    <div class="ad-btns le-btns"><button class="hb pill-btn le-save">Save for everyone</button>${isNew ? '' : `<button class="hb pill-btn le-reset">${custom ? 'Delete level' : 'Put back original'}</button>`}</div>
    <p class="ad-msg"></p>
    <p class="ad-note"><b>Health x</b> multiplies the enemy's health. <b>Level x</b> raises its level (3 = 3x stronger) or lowers it with a minus (-3 = 3x weaker), on its health, damage or both. <b>Boss buff x</b> makes it a boss with that buff (1 = not a boss). <b>Effects</b>: tap to turn on (lit) or off. <b>XP</b> is for the first win (replays give a fifth); leave it empty to work it out from how hard it is. Saved levels spread to every player your game connects with (through servers), and from them to others.</p>`;
  const $ = <T extends HTMLElement>(s: string) => b.querySelector(s) as T;
  const foes = $('.le-foes'), msg = $('.ad-msg'), est = $('.le-est');
  const val = (s: string) => $<HTMLInputElement>(s).value;
  const readFoe = (r: HTMLElement): Foe => {
    const q = <T extends HTMLElement>(s: string) => r.querySelector(s) as T;
    const t = q<HTMLSelectElement>('.le-t').value, base = UNIT_BY_ID.get(t)?.abilities ?? [];
    const on = [...r.querySelectorAll<HTMLElement>('.le-ab.on')].map((c) => c.dataset.a!);
    return [t, Math.min(MAX_K, Math.max(0.01, Number(q<HTMLInputElement>('.le-k').value) || 1)),
      Math.min(MAX_BOSS, Math.max(1, Number(q<HTMLInputElement>('.le-b').value) || 1)),
      q<HTMLInputElement>('.le-n').value.trim().slice(0, 30), lxRead(q<HTMLInputElement>('.le-l').value), q<HTMLSelectElement>('.le-s').value as LvStat,
      on.filter((a) => !(base as string[]).includes(a)), (base as string[]).filter((a) => !on.includes(a))];
  };
  const read = (): LevelData => {
    const xp = val('.le-xp').trim(), kd = $<HTMLSelectElement>('.le-kd').value;
    const ln = [...new Set(val('.le-ln').split(/[^0-9]+/).filter(Boolean).map(Number))].filter((n) => n !== id).slice(0, 12);
    return {
      n: val('.le-name').trim() || 'Custom Level',
      th: $<HTMLSelectElement>('.le-th').value as LevelData['th'],
      r: Math.max(0, Math.round(Number(val('.le-r')) || 0)), g: Math.max(0, Math.round(Number(val('.le-g')) || 0)),
      ...(xp ? { xp: Math.max(0, Math.round(Number(xp) || 0)) } : {}),
      ...(kd === 'purple' || kd === 'dark' ? { kd } : {}),
      ...(ln.length ? { ln } : {}),
      e: [...foes.querySelectorAll<HTMLElement>('.le-foe')].map(readFoe),
      ...(d.x !== undefined ? { x: d.x, y: d.y } : {}),
    };
  };
  let estT = 0;
  const upd = () => {
    const n = foes.childElementCount;
    $('.le-cnt').textContent = `(${n}/${MAX_FOES})`; ($('.le-add') as HTMLButtonElement).disabled = n >= MAX_FOES;
    clearTimeout(estT); est.textContent = 'Estimated level: …';
    estT = window.setTimeout(() => { const e = read().e; est.textContent = e.length ? `Estimated level: ${teamPower(e.map(([t, k, x, , lx, st]) => [t, k * lvPower(lx ?? 1, st), x])).toLocaleString()}` : 'Add at least one enemy.'; }, 400);
  };
  // a new unit type: its effect boxes start as that unit's own
  foes.addEventListener('change', (e) => {
    const s = e.target as HTMLElement; if (!s.classList.contains('le-t')) return;
    const r = s.closest('.le-foe') as HTMLElement, f = readFoe(r);
    r.outerHTML = row([f[0], f[1], f[2], f[3], f[4], f[5], [], []]);
  });
  foes.addEventListener('input', upd); foes.addEventListener('change', upd);
  foes.addEventListener('click', (e) => { const ab = (e.target as HTMLElement).closest('.le-ab'); if (ab) { ab.classList.toggle('on'); audio.play('click'); return; } const x = (e.target as HTMLElement).closest('.le-del'); if (x) { x.parentElement!.remove(); upd(); } });
  $('.le-add').onclick = () => {
    if (foes.childElementCount >= MAX_FOES) return;
    const rows = foes.querySelectorAll<HTMLElement>('.le-foe'), last: Foe = rows.length ? readFoe(rows[rows.length - 1]) : ['peasant', 1, 1, '', 1, 'both', [], []];
    foes.insertAdjacentHTML('beforeend', row([last[0], last[1], 1, '', last[4], last[5], last[6], last[7]])); upd(); audio.play('click');
  };
  $('.le-save').onclick = () => {
    if (isNew) { // the number asked for, or the next free one after it (names like "Level 50" follow it)
      const want = Math.round(Number(val('.le-id')) || id), got = freeId(want);
      const nm = $<HTMLInputElement>('.le-name');
      if (/^Level \d+$/.test(nm.value.trim()) || !nm.value.trim()) nm.value = `Level ${got}`;
      $<HTMLInputElement>('.le-id').value = String(got); id = got;
      if (got !== want) msg.textContent = `Level ${want} is taken, so it's level ${got}. `;
    }
    const v = read();
    if (!v.e.length) { msg.textContent = 'Add at least one enemy.'; audio.play('error'); return; }
    const pre = msg.textContent?.endsWith('. ') ? msg.textContent : '';
    msg.textContent = pre + 'Saving…';
    void publishLevel(id, JSON.stringify(v)).then((r) => { msg.textContent = pre + r.msg; audio.play(r.ok ? 'coin' : 'error'); if (r.ok) setTimeout(close, pre ? 1800 : 700); });
  };
  const reset = b.querySelector('.le-reset') as HTMLElement | null;
  let sure = false;
  if (reset) reset.onclick = () => {
    if (!sure) { sure = true; reset.textContent = 'Sure?'; return; }
    void publishLevel(id, '').then((r) => { msg.textContent = r.msg; audio.play(r.ok ? 'close' : 'error'); if (r.ok) setTimeout(close, 700); });
  };
  upd();
}
