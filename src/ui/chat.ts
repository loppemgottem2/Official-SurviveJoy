import { ICONS } from './icons';
import { el, $ } from './hud';

const MAX = 10;

/** See-through chat panel under the left-side buttons. Keeps the latest 10 messages. */
export class ChatBox {
  root = el('div', 'chatbox');
  private log: HTMLElement;
  private input: HTMLInputElement;
  private msgs: { n: string; m: string; mine: boolean; sys: boolean }[] = [];
  open = false;

  constructor(hud: HTMLElement, private onSend: (text: string) => void) {
    this.root.innerHTML = `<div class="chat-msgs"><div class="chat-empty">No messages yet. Say hi!</div></div>
      <form class="chat-row"><input id="chat-input" maxlength="120" placeholder="Tap to chat…" enterkeyhint="send" autocomplete="off"><button class="hb chat-send" aria-label="Send">${ICONS.send}</button></form>`;
    this.log = $('.chat-msgs', this.root);
    this.input = $<HTMLInputElement>('input', this.root);
    const form = $<HTMLFormElement>('form', this.root);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const t = this.input.value.trim();
      if (t) this.onSend(t);
      this.input.value = '';
    });
    // keep taps and scrolls in the panel from moving the player or camera
    for (const ev of ['pointerdown', 'pointermove', 'wheel'] as const) this.root.addEventListener(ev, (e) => e.stopPropagation());
    hud.append(this.root);
    new ResizeObserver(() => this.fitPlaceholder()).observe(this.input);
  }

  /** Shrink the "Tap to chat…" hint so it always fits the box, whatever its width. */
  private fitPlaceholder() {
    const cs = getComputedStyle(this.input);
    const avail = this.input.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 2;
    if (avail <= 0) return;
    const ctx = document.createElement('canvas').getContext('2d')!;
    ctx.font = `${cs.fontWeight} 16px ${cs.fontFamily}`;
    const w = ctx.measureText(this.input.placeholder).width;
    const size = Math.max(8, Math.min(16, (16 * avail) / w));
    this.input.style.setProperty('--ph-size', size.toFixed(1) + 'px');
  }

  toggle(force?: boolean) {
    this.open = force ?? !this.open;
    this.root.classList.toggle('open', this.open);
    if (this.open) { this.scrollToEnd(); this.fitPlaceholder(); }
    else this.input.blur();
  }

  add(name: string, m: string, mine = false, sys = false) {
    this.msgs.push({ n: name, m, mine, sys });
    if (this.msgs.length > MAX) this.msgs.shift();
    const nearEnd = this.log.scrollHeight - this.log.scrollTop - this.log.clientHeight < 30;
    this.render();
    if (nearEnd || mine) this.scrollToEnd();
  }

  private render() {
    this.log.innerHTML = '';
    for (const c of this.msgs) {
      const row = el('div', 'chat-line' + (c.mine ? ' mine' : '') + (c.sys ? ' sys' : ''));
      if (c.sys) row.textContent = c.m;
      else { const b = el('b'); b.textContent = c.n + ': '; row.append(b, document.createTextNode(c.m)); }
      this.log.append(row);
    }
  }

  private scrollToEnd() { this.log.scrollTop = this.log.scrollHeight; }
}
