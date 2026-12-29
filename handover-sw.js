// Lets the shift handover page open with no signal once it has been opened with one. It controls handover.html only.
// It asks the network first, so a corrected phrase reaches people, and uses the saved copy after 3 seconds or with no signal.
const CACHE = 'sqcdp-handover-1';
const FILES = ['handover.html', 'vendor/qrcode.js'];

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('sqcdp-handover-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url), file = FILES.find((f) => url.pathname === new URL(f, self.location).pathname);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin || !file) return;
  const saved = () => caches.match(new URL(file, self.location).href);
  const fresh = fetch(e.request, { cache: 'no-cache' }).then(async (r) => {
    if (r.ok) await (await caches.open(CACHE)).put(new URL(file, self.location).href, r.clone());
    return r.ok ? r : (await saved()) || r;
  });
  e.waitUntil(fresh.catch(() => {}));
  const slow = new Promise((go) => setTimeout(go, 3000)).then(saved).then((r) => r || fresh);
  e.respondWith(Promise.race([fresh, slow]).catch(async () => (await saved()) || Response.error()));
});
