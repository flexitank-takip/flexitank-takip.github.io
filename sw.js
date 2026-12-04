// LiquA Üretim Takip — çevrimdışı çalışma
const CACHE = 'liqua-uretim-v2.0.0';
const ASSETS = ['./', './index.html', './manifest.webmanifest', './logo-white.png', './logo-green.png',
  './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png', './favicon.png', './jsQR.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Sayfa: önce ağdan dene (güncelleme gelsin), 3 sn içinde gelmezse önbellekten aç
function networkFirst(request, key) {
  return new Promise(resolve => {
    let done = false;
    const fallback = () => caches.match(key).then(r => { if (!done) { done = true; resolve(r || fetch(request)); } });
    const timer = setTimeout(fallback, 3000);
    fetch(request).then(resp => {
      clearTimeout(timer);
      if (resp && resp.ok) { const copy = resp.clone(); caches.open(CACHE).then(c => c.put(key, copy)); }
      if (!done) { done = true; resolve(resp); }
    }).catch(() => { clearTimeout(timer); fallback(); });
  });
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname.endsWith('google.com') || url.hostname.endsWith('googleusercontent.com')) return; // veri istekleri asla önbelleğe alınmaz
  if (url.origin === self.location.origin) {
    if (req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html')) {
      e.respondWith(networkFirst(req, './index.html'));
      return;
    }
    e.respondWith(caches.match(req).then(r => r || fetch(req)));
    return;
  }
  if (url.hostname === 'cdn.jsdelivr.net') {
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(resp => {
      if (resp && resp.ok) { const copy = resp.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return resp;
    })));
  }
});
