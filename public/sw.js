// No longer used: removes itself from devices that installed it.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', () => { self.registration.unregister(); });
