// SurviveJoy service worker: lets Android install the game to the home screen.
// It doesn't cache anything, so updates always load straight away.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).catch(() => new Response('<body style="background:#000;color:#fff;font:20px sans-serif;text-align:center;padding-top:40vh">SurviveJoy needs the internet. Reconnect and reopen.</body>', { headers: { 'Content-Type': 'text/html' } })));
});
