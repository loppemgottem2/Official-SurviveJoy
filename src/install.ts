// "Add to Home Screen" popup shown when you tap to start (Android Chrome gets the real install button).
import { modal } from './ui/hud';
import { ICONS } from './ui/icons';

interface InstallEvent extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>; }
let deferred: InstallEvent | null = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e as InstallEvent; });
addEventListener('appinstalled', () => { deferred = null; try { localStorage.setItem('sj.installed', '1'); } catch { /* */ } });

if ('serviceWorker' in navigator) addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => { /* not available */ }); });

const standalone = () => matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };

/** Ask once per launch, unless it's already on the home screen or you said don't ask again. */
export function askInstall(play: (n: 'click' | 'pop' | 'coin') => void) {
  if (standalone()) { try { navigator.storage?.persist?.(); } catch { /* */ } return; }
  if (get('sj.noInstallAsk') === '1') return;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const { body, close } = modal('ADD TO HOME SCREEN', undefined, 'small install');
  body.innerHTML = `<div class="inst"><img class="inst-ic" alt="" src="./icon-192.png"><div>
      <b>Add SurviveJoy to your home screen?</b>
      <p class="muted">It opens full screen like an app, straight from your home screen.</p></div></div>
    <p class="inst-how muted" hidden></p>
    <div class="row inst-row"><button class="hb pill-btn inst-add">${ICONS.plus}<span>Add to Home Screen</span></button><button class="hb pill-btn ghost inst-no">Not now</button></div>
    <label class="inst-never"><input type="checkbox"> Don't ask again</label>`;
  const how = body.querySelector<HTMLElement>('.inst-how')!;
  const never = body.querySelector<HTMLInputElement>('.inst-never input')!;
  const done = () => { if (never.checked) { try { localStorage.setItem('sj.noInstallAsk', '1'); } catch { /* */ } } close(); };
  body.querySelector<HTMLElement>('.inst-no')!.onclick = () => { play('click'); done(); };
  never.onchange = () => { if (never.checked) { try { localStorage.setItem('sj.noInstallAsk', '1'); } catch { /* */ } } };
  body.querySelector<HTMLElement>('.inst-add')!.onclick = async () => {
    play('click');
    if (deferred) {
      const e = deferred; deferred = null;
      await e.prompt();
      const { outcome } = await e.userChoice;
      if (outcome === 'accepted') { play('coin'); close(); }
      return;
    }
    how.hidden = false;
    how.innerHTML = ios
      ? 'On iPhone/iPad: tap the <b>Share</b> button in Safari, then <b>Add to Home Screen</b>.'
      : 'Open your browser menu <b>⋮</b> (top right) and choose <b>Install app</b> or <b>Add to Home screen</b>.';
  };
}
