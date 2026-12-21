// The Level Editor (owner and admins): change any level on the map, or make a new one wherever you tap, and save it
// for everyone (see customLevels.ts). You're in the level itself while you edit (its battlefield, its enemies and your
// team, the way a battle shows them), like the Online RPG enemy builder: tap an enemy (on the field or in the row) to
// change it, tap it again to take it off, + to add one. Each enemy can be any kind of unit, any strength and level
// (higher or lower), made a boss with any buff, given or stripped of effects, and given its own name. The Level tab
// has the rest: its name, battlefield, type, rewards, and trails to other levels. Preview shows it full screen.
import { el } from './hud';
import { UNIT_BY_ID, UnitDef } from '../units';
import { Level, LEVELS, cropOf, churchZone, editAll } from '../rpgmap';
import { teamPower } from '../teamSim';
import { publishLevel } from '../admin';
import { ABILITY_NAME, unitAttrs } from './unitStats';
import { LevelData, LvStat, dataOf, THEMES, MAX_FOES, MAX_K, MAX_BOSS, nextCustomId, isMapLevel, freeId, lvPower, ABILITIES, levelOf, peekLevel } from '../customLevels';
import { BattleStage } from '../battle3d';
import { thumbs } from '../thumbs';
import { encodeSkin } from '../skin';
import { ICONS } from './icons';
import type { Audio } from '../audio';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const KINDS = [...UNIT_BY_ID.values()].filter((u) => !u.shiny);
const fmt = (n: number) => String(+n.toPrecision(6));
const thumb = (t: string) => { const u = UNIT_BY_ID.get(t); return u ? thumbs.skin(encodeSkin(u.make()), u.acc) : ''; };

/** What the map gives the editor to show a level the way a battle does: your team, and each enemy's model and size. */
export interface EditorLook {
  team: () => UnitDef[];
  foes: (l: Level) => { u: UnitDef; size: number; hp: number; atk: number; ulv: number; boss: number; buff: number; mult: number; stat: LvStat }[];
  /** your team's estimated level */ teamLevel: () => Promise<number>;
  /** show the map (on) while editing, centred on this level, or go back */ mapView: (on: boolean, focus: number) => void;
}

/** Opens the editor for a level on the map, or (with `at`) for a new level at that spot. */
export function openLevelEditor(audio: Audio, l: Level | null, at: { x: number; y: number } | undefined, look: EditorLook) {
  const isNew = !l, custom = !!l && !isMapLevel(l.id);
  let id = l ? l.id : nextCustomId();
  const d: LevelData = l ? dataOf(l) : { n: `Level ${id}`, e: [['peasant', 1, 1, '', 1, 'both', [], []]], r: 50, g: 0, x: Math.round(at!.x * 10) / 10, y: Math.round(at!.y * 10) / 10 };
  if (!d.th) d.th = l?.theme ?? levelOf(d, id, null).theme;
  let teamOn = false, teamLv = '', peekUndo: (() => void) | null = null;
  let sel = d.e.length ? 0 : -1, tab: 'Enemies' | 'Level' = 'Enemies', preview = false, sure = false, msgText = '';

  const page = el('div', 'rpg-online-build le-page');
  document.body.append(page);
  const view = el('div', 'rpg-3d on-view');
  page.append(view);
  // zoom (+ / − / back, or pinch), drag to turn the camera, tap an enemy to pick it
  const zoom = el('div', 'on-zoom'), zin = el('button', 'hb on-zbtn', '+'), zout = el('button', 'hb on-zbtn', '−'), zre = el('button', 'hb on-zbtn on-zre', '⟲');
  zin.onclick = () => { audio.play('click'); stage?.orbit(0, 0, 0.8); }; zout.onclick = () => { audio.play('click'); stage?.orbit(0, 0, 1.25); };
  zre.onclick = () => { audio.play('click'); stage?.resetCam(); };
  zoom.append(zin, zout, zre); page.append(zoom);
  const x = el('button', 'hb close le-x', ICONS.close); x.onclick = () => { audio.play('close'); close(); }; page.append(x);
  const pvBack = el('button', 'hb pill-btn le-pvback', '◀ Back to editing'); pvBack.onclick = () => { audio.play('click'); setPreview(false); }; page.append(pvBack);
  const fingers = new Map<number, { x: number; y: number }>();
  let down: { x: number; y: number; moved: number } | null = null;
  view.onpointerdown = (e) => { fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); down = fingers.size === 1 ? { x: e.clientX, y: e.clientY, moved: 0 } : null; try { view.setPointerCapture(e.pointerId); } catch { /* fine */ } };
  view.onpointermove = (e) => {
    const was = fingers.get(e.pointerId); if (!was || !stage) return;
    const pts = [...fingers.values()], d0 = pts.length === 2 ? Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) : 0;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (down) down.moved += Math.abs(e.clientX - was.x) + Math.abs(e.clientY - was.y);
    if (fingers.size === 1) stage.orbit(-(e.clientX - was.x) * 0.008, -(e.clientY - was.y) * 0.008);
    else if (fingers.size === 2 && d0 > 0) { const q = [...fingers.values()]; stage.orbit(0, 0, d0 / Math.max(1, Math.hypot(q[0].x - q[1].x, q[0].y - q[1].y))); }
  };
  view.onpointerup = (e) => {
    fingers.delete(e.pointerId);
    if (!down || down.moved > 12 || !stage || preview) { down = null; return; }
    // a tap: the enemy nearest to it (on screen) gets picked
    let best = -1, bd = 70;
    foeUnits.forEach((u, i) => { const q = stage!.screen(u, 1.3 * u.size), dd = Math.hypot(q.x - e.clientX, q.y - e.clientY); if (dd < bd) { bd = dd; best = i; } });
    down = null;
    if (best >= 0 && best !== sel) { audio.play('click'); sel = best; tab = 'Enemies'; rings(); draw(); }
  };
  view.onpointercancel = (e) => { fingers.delete(e.pointerId); down = null; };
  view.onwheel = (e) => { e.preventDefault(); stage?.orbit(0, 0, Math.exp(e.deltaY * 0.0012)); };

  // ---- the level itself, on its battlefield ----
  let stage: BattleStage | null = null, foeUnits: BattleStage['units'] = [], stageKey = '', placeT = 0;
  const now = () => levelOf(d, id, l);
  const makeStage = () => {
    const lv = now();
    stage?.dispose(); view.innerHTML = '';
    stage = new BattleStage(view, lv.theme, lv.id, cropOf(lv), lv.inside || lv.place === 'ship' || lv.secret ? undefined : lv.name, lv.theme === 'church' && !lv.secret ? churchZone(lv) : undefined);
    stageKey = lv.theme + '|' + lv.name + '|' + (lv.kind ?? '');
    placeAll(true);
  };
  const team = look.team();
  const placeAll = (soon = false) => {
    clearTimeout(placeT);
    placeT = window.setTimeout(() => {
      if (!stage) return;
      const lv = now();
      if (lv.theme + '|' + lv.name + '|' + (lv.kind ?? '') !== stageKey) { makeStage(); return; } // a new battlefield
      stage.clearUnits();
      team.forEach((u, i) => { const t = stage!.addUnit(u.make(), u.acc, -1, i, team.length, u.rig); if (u.shiny) stage!.shiny(t); t.ring.visible = false; });
      const fs = look.foes(lv);
      foeUnits = fs.map((f, i) => { const t = stage!.addUnit(f.u.make(), f.u.acc, 1, i, fs.length, f.u.rig, f.size); if (f.u.shiny) stage!.shiny(t); return t; });
      rings();
    }, soon ? 0 : 250);
  };
  const rings = () => foeUnits.forEach((u, i) => { u.ring.visible = !preview && i === sel; });
  const setPreview = (on: boolean) => { preview = on; page.classList.toggle('pv', on); rings(); requestAnimationFrame(() => stage?.resetCam()); };

  // ---- the panel under it ----
  const panel = el('div', 'on-panel le-panel');
  page.append(panel);
  let estT = 0, est = '…';
  const estimate = () => {
    clearTimeout(estT); est = '…';
    estT = window.setTimeout(() => { est = d.e.length ? teamPower(d.e.map(([t, k, b, , lx, st]) => [t, k * lvPower(lx ?? 1, st), b])).toLocaleString() : '-'; const b = panel.querySelector('.le-est b'); if (b) b.textContent = est; }, 400);
  };
  const changed = () => { placeAll(); estimate(); draw(); };
  const opt = (label: string, ...kids: (HTMLElement | string)[]) => { const r = el('div', 'on-opt le-opt', `<span>${label}</span>`); r.append(...kids); return r; };
  /** a row with a tip under its name (on the left, kept apart from the controls) */
  /** rows as usual, with a small tip line just under them (full width: no gaps) */
  const tipRows = (tip: string, ...rows: HTMLElement[]) => { const w = el('div', 'le-tiprows'); w.append(...rows, el('small', 'le-tip', tip)); return w; };
  const chip = (text: string, on: boolean, fn: () => void) => { const b = el('button', 'on-chip' + (on ? ' on' : ''), text); b.onclick = () => { audio.play('click'); fn(); }; return b; };
  /** a number box: typing changes it (the field and the rest follow once you're done), ÷2 / ×2 beside it */
  const numBox = (cur: number, lo: number, hi: number, set: (v: number) => void, steps = true, cls = '') => {
    const inp = el('input', 'le-num ' + cls) as HTMLInputElement;
    inp.type = 'text'; inp.inputMode = 'decimal'; inp.value = fmt(cur); inp.autocomplete = 'off';
    const put = (v: number, redraw: boolean) => { if (!Number.isFinite(v)) return; v = Math.min(hi, Math.max(lo, v)); set(v); if (redraw) changed(); else { placeAll(); estimate(); } };
    inp.oninput = () => { const v = Number(inp.value); if (inp.value.trim() && Number.isFinite(v) && v !== 0) put(Math.abs(v), false); };
    inp.onchange = () => { const v = Number(inp.value); put(Number.isFinite(v) && v !== 0 ? Math.abs(v) : cur, true); };
    if (!steps) return [inp];
    const less = chip('÷2', false, () => put(Number(inp.value) / 2 || cur, true)), more = chip('×2', false, () => put((Number(inp.value) || cur) * 2, true));
    less.classList.add('on-step'); more.classList.add('on-step');
    return [less, inp, more];
  };
  const textBox = (cur: string, max: number, ph: string, set: (v: string) => void) => {
    const inp = el('input', 'le-txt') as HTMLInputElement; inp.value = cur; inp.maxLength = max; inp.placeholder = ph;
    inp.oninput = () => { set(inp.value); }; inp.onchange = () => { set(inp.value.trim()); placeAll(); }; return inp;
  };

  const draw = () => {
    if (!page.isConnected) return;
    panel.innerHTML = '';
    const head = el('div', 'on-btop le-top', `<span><button class="le-plus">${teamOn ? '−' : '+'}</button><b>${isNew ? 'NEW LEVEL' : `EDIT LEVEL ${id}`}</b>${custom ? ' · made in the editor' : ''}</span><span class="le-est">Estimated level: <b>${est}</b></span><span>Enemies ${d.e.length}/${MAX_FOES}</span>`);
    panel.append(head);
    // the + left of the title: your own team's estimated level, to compare
    (head.querySelector('.le-plus') as HTMLElement).onclick = () => {
      audio.play('click'); teamOn = !teamOn;
      if (teamOn && !teamLv) void look.teamLevel().then((v) => { teamLv = v.toLocaleString(); const b = panel.querySelector('.le-team b'); if (b) b.textContent = teamLv; });
      draw();
    };
    if (teamOn) head.insertAdjacentHTML('beforeend', `<span class="le-team">Your Team Level: <b>${teamLv || '…'}</b></span>`);
    const tabs = el('div', 'on-opt le-tabs');
    for (const t of ['Enemies', 'Level'] as const) tabs.append(chip(t === 'Level' ? 'Level settings' : t, tab === t, () => { tab = t; draw(); panel.scrollTop = 0; }));
    // Map view: the RPG map with this level's trails as they are now (not saved yet), then back
    tabs.append(chip('Map view', false, () => mapView(true)));
    panel.append(tabs);
    if (tab === 'Enemies') enemies(); else settings();
    // the buttons at the bottom
    const btns = el('div', 'le-btns');
    btns.append(chip('Preview', false, () => setPreview(true)));
    const save = el('button', 'hb pill-btn le-save', 'Save for everyone'); save.onclick = doSave; btns.append(save);
    if (!isNew) { const r = el('button', 'hb pill-btn le-reset', sure ? 'Sure?' : custom ? 'Delete level' : 'Put back original'); r.onclick = doReset; btns.append(r); }
    panel.append(btns, el('p', 'ad-msg le-msg', esc(msgText)));
  };

  function enemies() {
    const slots = el('div', 'on-slots');
    d.e.forEach((f, i) => {
      const b = el('button', 'on-slot' + (i === sel ? ' on' : '') + (f[2] > 1 ? ' boss' : ''), `<img src="${thumb(f[0])}" alt="">${(f[4] ?? 1) !== 1 ? `<em>${(f[4] ?? 1) > 1 ? 'x' : '÷'}${fmt((f[4] ?? 1) > 1 ? f[4]! : 1 / f[4]!)}</em>` : ''}${f[2] > 1 ? `<span class="on-skull">${ICONS.skull}</span>` : ''}`);
      // tap an enemy to pick it; tap the picked one again to take it off
      b.onclick = () => { if (i === sel) { audio.play('close'); d.e.splice(i, 1); sel = Math.min(sel, d.e.length - 1); changed(); return; } audio.play('click'); sel = i; rings(); draw(); };
      slots.append(b);
    });
    if (d.e.length < MAX_FOES) { const add = el('button', 'on-slot on-add', '<b>+</b><small>Add</small>'); add.onclick = () => { audio.play('open'); picker(-1); }; slots.append(add); }
    panel.append(slots);
    const f = d.e[sel];
    if (!f) { panel.append(el('p', 'on-hint', 'Tap <b>+</b> to add enemies.')); return; }
    const u = UNIT_BY_ID.get(f[0])!, ed = el('div', 'on-edit le-edit');
    const kind = el('button', 'on-chip le-kind', `<img src="${thumb(f[0])}" alt=""> ${esc(u.name)} <small>${u.hp} HP · ${u.atk} dmg</small> · Change`);
    kind.onclick = () => { audio.play('open'); picker(sel); };
    ed.append(kind);
    ed.append(tipRows('Increasing unit health increases the level number of the unit and unit size.', opt('Health', el('i', 'le-x1', 'x'), ...numBox(f[1], 0.01, MAX_K, (v) => { f[1] = v; }))));
    // level: stronger (x3 = three times stronger) or weaker (÷3 = three times weaker)
    const lx = f[4] ?? 1, up = lx >= 1;
    ed.append(tipRows('This is the unit multiplication of health/damage, and it also multiplies the units level and adds size.',
      opt('Level', chip('Stronger ×', up, () => { if (!up) { f[4] = 1 / lx; changed(); } }), chip('Weaker ÷', !up, () => { if (up) { f[4] = lx > 1 ? 1 / lx : 1 / 2; changed(); } })),
      opt('', ...numBox(up ? lx : 1 / lx, 1, MAX_K, (v) => { f[4] = up ? v : 1 / v; }))));
    if (lx !== 1) ed.append(opt('Affects', ...(['both', 'hp', 'atk'] as LvStat[]).map((s) => chip(s === 'both' ? 'Both' : s === 'hp' ? 'Health' : 'Damage', (f[5] ?? 'both') === s, () => { f[5] = s; changed(); }))));
    ed.append(opt('Boss', chip(f[2] > 1 ? 'Boss' : 'Not a boss', f[2] > 1, () => { f[2] = f[2] > 1 ? 1 : 2; changed(); }), ...(f[2] > 1 ? [el('i', 'le-x1', 'buff x'), ...numBox(f[2], 1, MAX_BOSS, (v) => { f[2] = v; })] : [])));
    ed.append(opt('Name', textBox(f[3], 30, 'Name (optional)', (v) => { f[3] = v.slice(0, 30); })));
    // effects: lit = it has it (its own ones start lit)
    const base = u.abilities as string[], fx = el('div', 'on-opt on-fx', '<span>Effects</span>');
    for (const a of ABILITIES) {
      const on = (base.includes(a) && !(f[7] ?? []).includes(a)) || (f[6] ?? []).includes(a);
      fx.append(chip(ABILITY_NAME[a], on, () => {
        const add = (f[6] ??= []), rm = (f[7] ??= []);
        if (base.includes(a)) { if (on) rm.push(a); else rm.splice(rm.indexOf(a), 1); } else if (on) add.splice(add.indexOf(a), 1); else add.push(a);
        changed();
      }));
    }
    ed.append(fx, el('p', 'on-hint', 'Tap the picked enemy again (in the row) to take it off. Tap an enemy on the field to pick it.'));
    panel.append(ed);
  }

  function settings() {
    const ed = el('div', 'on-edit le-edit');
    if (isNew) ed.append(opt('Number', ...numBox(id, 1, 8999, (v) => { id = Math.round(v); }, false)));
    ed.append(opt('Name', textBox(d.n, 40, 'Level name', (v) => { d.n = v; })));
    const th = el('select', 'le-sel') as HTMLSelectElement;
    th.innerHTML = THEMES.map((t) => `<option value="${t}"${t === d.th ? ' selected' : ''}>${t}</option>`).join('');
    th.onchange = () => { audio.play('click'); d.th = th.value as LevelData['th']; placeAll(true); };
    ed.append(opt('Battlefield', th));
    ed.append(opt('Type', chip('Normal', !d.kd, () => { delete d.kd; changed(); }), chip('Purple', d.kd === 'purple', () => { d.kd = 'purple'; changed(); }), chip('Dark purple', d.kd === 'dark', () => { d.kd = 'dark'; changed(); })));
    ed.append(opt('Coins', ...numBox(d.r, 0, 1e9, (v) => { d.r = Math.round(v); }, false)));
    ed.append(opt('Gems', ...numBox(d.g, 0, 1e7, (v) => { d.g = Math.round(v); }, false)));
    const xp = el('input', 'le-num') as HTMLInputElement; xp.inputMode = 'numeric'; xp.placeholder = 'auto'; xp.value = d.xp === undefined ? '' : String(d.xp);
    xp.onchange = () => { const v = Math.round(Number(xp.value)); if (xp.value.trim() && Number.isFinite(v)) d.xp = Math.max(0, v); else delete d.xp; };
    ed.append(opt('XP', xp));
    // trails: tap a nearby level to join (or unjoin) a trail to it, or type any level numbers
    const me = l ?? { x: d.x ?? 0, y: d.y ?? 0 }, ln = (d.ln ??= []);
    const near = LEVELS.filter((o) => o.id > 0 && o.id !== id && !o.secret).sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y)).slice(0, 10);
    const shown = [...new Set([...near.map((o) => o.id), ...ln])];
    const tr = el('div', 'on-opt on-fx', '<span>Trails to</span>');
    for (const n of shown) tr.append(chip(`Level ${n}`, ln.includes(n), () => { const i = ln.indexOf(n); if (i >= 0) ln.splice(i, 1); else if (ln.length < 12) ln.push(n); else audio.play('error'); draw(); }));
    ed.append(tr);
    const more = el('input', 'le-txt') as HTMLInputElement; more.inputMode = 'numeric'; more.placeholder = 'Other levels, e.g. 12, 40';
    more.onchange = () => { for (const n of more.value.split(/[^0-9]+/).filter(Boolean).map(Number)) if (n !== id && !ln.includes(n) && ln.length < 12) ln.push(n); draw(); };
    ed.append(opt('', more));
    ed.append(el('p', 'on-hint', '<b>XP</b> is for the first win (replays give a fifth); leave it empty to work it out from how hard it is. Saved levels spread to every player your game connects with, and from them to others.'));
    panel.append(ed);
  }

  /** every kind of unit: tap one to add it (slot -1) or to turn the picked enemy into it */
  function picker(slot: number) {
    const back = el('div', 'rpg-sheet-back'), sh = el('div', 'rpg-sheet on-pick', `<h3>${slot < 0 ? 'Add an enemy' : 'Change to'}</h3>`);
    const grid = el('div', 'on-grid');
    for (const u of KINDS) {
      const b = el('button', 'on-unit', `<img src="${thumb(u.id)}" alt=""><b>${esc(u.name)}</b>`);
      b.onclick = () => {
        audio.play('pop'); back.remove();
        if (slot < 0) { const last = d.e[d.e.length - 1]; d.e.push([u.id, last?.[1] ?? 1, 1, '', last?.[4] ?? 1, last?.[5] ?? 'both', [], []]); sel = d.e.length - 1; }
        else { const f = d.e[slot]; f[0] = u.id; f[6] = []; f[7] = []; } // a new kind: its effects start as its own
        changed();
      };
      grid.append(b);
    }
    const cx = el('button', 'hb close rpg-sheet-x', ICONS.close); cx.onclick = () => { audio.play('close'); back.remove(); };
    sh.append(grid, cx); back.append(sh); back.onclick = (e) => { if (e.target === back) back.remove(); }; page.append(back);
  }

  // ---- Map view ----
  const mapBack = el('button', 'hb pill-btn le-mapback', '');
  mapBack.onclick = () => { audio.play('click'); mapView(false); };
  function mapView(on: boolean) {
    if (on) {
      peekUndo?.(); peekUndo = peekLevel(now(), d.ln ?? [], isNew);
      look.mapView(true, id); page.style.display = 'none';
      mapBack.innerHTML = `◀ Back to ${isNew ? 'the new level' : `Level ${id}`}`; document.body.append(mapBack);
    } else {
      peekUndo?.(); peekUndo = null; mapBack.remove();
      look.mapView(false, id); page.style.display = ''; requestAnimationFrame(() => stage?.resetCam());
    }
  }

  // ---- an "i" over each enemy's head: tap it for that enemy's info ----
  const tags = el('div', 'le-tags'); page.append(tags);
  let tagRaf = 0, infoOf = -1;
  const tagLoop = () => {
    tagRaf = 0; if (!page.isConnected) return;
    // the map was closed (or the Level Editor turned off with Done) while it showed the map: the editor goes too
    if (peekUndo && (!editAll.on || !document.querySelector('.rpg-map'))) { close(); return; }
    if (stage && page.style.display !== 'none') {
      const vr = view.getBoundingClientRect();
      while (tags.childElementCount < foeUnits.length) { const b = el('button', 'le-i', 'i'); const i = tags.childElementCount; b.onclick = (e) => { e.stopPropagation(); audio.play('click'); showInfo(i); }; tags.append(b); }
      while (tags.childElementCount > foeUnits.length) tags.lastElementChild!.remove();
      foeUnits.forEach((u, i) => {
        const q = stage!.screen(u, 3.0 * u.size), b = tags.children[i] as HTMLElement;
        const inView = q.x > vr.left && q.x < vr.right && q.y > vr.top && q.y < vr.bottom;
        b.style.display = inView ? '' : 'none'; b.style.transform = `translate(${q.x.toFixed(1)}px, ${q.y.toFixed(1)}px)`;
      });
    }
    tagRaf = requestAnimationFrame(tagLoop);
  };
  tagRaf = requestAnimationFrame(tagLoop);
  const infoBox = el('div', 'le-info');
  function showInfo(i: number) {
    if (infoOf === i && infoBox.isConnected) { infoBox.remove(); infoOf = -1; return; }
    const f = look.foes(now())[i], e = d.e[i]; if (!f || !e) return;
    infoOf = i;
    const lx = f.mult, st = { both: 'health & damage', hp: 'health', atk: 'damage' }[f.stat];
    infoBox.innerHTML = `<b class="le-iname">${esc(e[3] || f.u.name)}</b>${e[3] ? ` <small>(${esc(f.u.name)})</small>` : ''}
      <p>❤ <b>${f.hp.toLocaleString()}</b> health · ⚔ <b>${f.atk.toLocaleString()}</b> damage · Unit Level <b>${f.ulv.toLocaleString()}</b> · Size <b>${f.size.toFixed(2)}x</b></p>
      ${e[1] !== 1 ? `<p>Health x${fmt(e[1])}</p>` : ''}${lx !== 1 ? `<p>${lx > 1 ? 'Multiplied' : 'Divided'} x${lx >= 1 ? fmt(lx) : `1/${fmt(1 / lx)}`} ${st}</p>` : ''}
      ${f.boss > 1 ? `<p>Boss x${fmt(f.boss)}</p>` : f.buff > 0 ? `<p>Buffed +${Math.round(f.buff * 100)}% by its boss</p>` : ''}
      ${unitAttrs(f.u)}<p class="le-ihint">Tap an attribute or ability to see what it does.</p>`;
    const x = el('button', 'hb close le-ix', ICONS.close); x.onclick = () => { audio.play('close'); infoBox.remove(); infoOf = -1; };
    infoBox.append(x); page.append(infoBox);
  }

  const say = (t: string) => { msgText = t; const m = panel.querySelector('.le-msg'); if (m) m.textContent = t; };
  function doSave() {
    let pre = '';
    if (isNew) { // the number asked for, or the next free one after it (names like "Level 50" follow it)
      const want = id, got = freeId(want);
      if (/^Level \d+$/.test(d.n.trim()) || !d.n.trim()) d.n = `Level ${got}`;
      id = got;
      if (got !== want) pre = `Level ${want} is taken, so it's level ${got}. `;
    }
    if (!d.e.length) { say('Add at least one enemy.'); audio.play('error'); return; }
    const ln = [...new Set(d.ln ?? [])].filter((n) => n !== id).slice(0, 12);
    const v: LevelData = { ...d, n: d.n.trim() || 'Custom Level', e: d.e.map((f) => [f[0], f[1], f[2], f[3].trim().slice(0, 30), f[4] ?? 1, f[5] ?? 'both', f[6] ?? [], f[7] ?? []]) };
    if (ln.length) v.ln = ln; else delete v.ln;
    say(pre + 'Saving…');
    void publishLevel(id, JSON.stringify(v)).then((r) => { say(pre + r.msg); audio.play(r.ok ? 'coin' : 'error'); if (r.ok) setTimeout(close, pre ? 1800 : 700); });
  }
  function doReset() {
    if (!sure) { sure = true; draw(); return; }
    void publishLevel(id, '').then((r) => { say(r.msg); audio.play(r.ok ? 'close' : 'error'); if (r.ok) setTimeout(close, 700); });
  }
  function close() { if (peekUndo) { peekUndo(); peekUndo = null; mapBack.remove(); editAll.peek = false; if (editAll.on && document.querySelector('.rpg-map')) look.mapView(false, id); } cancelAnimationFrame(tagRaf); clearTimeout(placeT); clearTimeout(estT); stage?.dispose(); stage = null; page.remove(); }

  makeStage(); estimate(); draw();
}
