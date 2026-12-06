// Home-screen only: on the loading screen, playing in the browser asks you to add SurviveJoy to your
// home screen first (Yes) or leave. From the home screen app it just starts.
interface InstallEvent extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>; }
let deferred: InstallEvent | null = null;
let onInstalled: (() => void) | null = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e as InstallEvent; });
addEventListener('appinstalled', () => { deferred = null; onInstalled?.(); });

if ('serviceWorker' in navigator) addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => { /* not available */ }); });

export const standalone = () => matchMedia('(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)').matches
  || (navigator as unknown as { standalone?: boolean }).standalone === true;

/** Called when TAP TO START is pressed. Runs `play` straight away in the home screen app. */
export function installGate(loader: HTMLElement, play: () => void, sfx: (n: 'click' | 'coin' | 'close') => void) {
  let devOk = false; try { devOk = localStorage.getItem('sj.browserPlay') === '1'; } catch { /* */ }
  if (standalone() || devOk) { try { navigator.storage?.persist?.(); } catch { /* */ } play(); return; }
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  loader.classList.add('gate');
  const box = document.createElement('div'); box.className = 'gate-box';
  box.innerHTML = `<img class="gate-ic" alt="" src="./icon-192.png">
    <p class="gate-q">Install the SurviveJoy app to play?</p>
    <p class="gate-sub">It installs as an app on your phone with its own icon, and opens full screen.</p>
    <p class="gate-how" hidden></p>
    <div class="gate-row"><button class="gate-yes">Install app</button><button class="gate-leave">Leave game</button></div>`;
  loader.append(box);
  const how = box.querySelector<HTMLElement>('.gate-how')!, row = box.querySelector<HTMLElement>('.gate-row')!;
  const added = () => { sfx('coin'); row.hidden = true; how.hidden = false; box.querySelector('.gate-q')!.textContent = 'Installed!'; box.querySelector<HTMLElement>('.gate-sub')!.hidden = true; how.innerHTML = 'Open the <b>SurviveJoy</b> app from your home screen or app list to play.'; };
  onInstalled = added;
  box.querySelector<HTMLElement>('.gate-yes')!.onclick = async (e) => {
    e.stopPropagation(); sfx('click');
    if (deferred) {
      const ev = deferred; deferred = null;
      await ev.prompt();
      if ((await ev.userChoice).outcome === 'accepted') added();
      return;
    }
    how.hidden = false;
    how.innerHTML = ios
      ? 'Tap the <b>Share</b> button in Safari, then <b>Add to Home Screen</b>. Then open the SurviveJoy app from your home screen.'
      : 'Tap the browser menu <b>⋮</b> (top right), then <b>Install app</b>. Then open the SurviveJoy app from your home screen. Already installed? Just open the app.';
  };
  box.querySelector<HTMLElement>('.gate-leave')!.onclick = (e) => {
    e.stopPropagation(); sfx('close');
    try { window.close(); } catch { /* */ }
    setTimeout(() => { if (history.length > 1) history.back(); else location.replace('about:blank'); }, 200);
  };
}
