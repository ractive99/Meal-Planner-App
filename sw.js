const CACHE_NAME = 'meal-planner-offline-v58';
const ASSETS = ['./index.html', './manifest.json', './icon.svg', './icon-180.png'];

const SDK = ['app', 'auth', 'database'].map((n) => `https://www.gstatic.com/firebasejs/12.7.0/firebase-${n}-compat.js`);

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll([...ASSETS.map((a) => new Request(a, { cache: 'reload' })), ...SDK])).catch(() => {})
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (SDK.includes(req.url)) {
    // Fixed version, so the saved copy never goes stale. Lets the app open offline.
    event.respondWith(caches.match(req.url).then((hit) => hit || fetch(req)));
    return;
  }
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    // Ask the website for the newest page every time and keep it as the offline copy.
    // If the website is unreachable or shows an error, open the offline copy.
    const isApp = /\/(index\.html)?$/.test(url.pathname);
    event.respondWith(
      fetch(req, { cache: 'no-cache' }).then((res) => {
        if (!isApp) return res;
        if (!res.ok) return caches.match('./index.html').then((hit) => hit || res);
        const copy = res.clone();
        event.waitUntil(caches.open(CACHE_NAME).then((c) => c.put('./index.html', copy)).catch(() => {}));
        return res;
      }).catch(() => caches.match('./index.html'))
    );
    return;
  }

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
