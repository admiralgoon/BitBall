// BITBALL service worker: always try for the newest page, fall back to the saved copy when offline.
const CACHE = 'bitball-app-v1';
const FILES = ['./', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
const FONTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())
));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('bitball-app-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())
));

async function newest(req){
  const cache = await caches.open(CACHE), page = req.mode === 'navigate';
  const key = page ? './' : req;
  const online = fetch(req.url, { cache:'no-cache' }).then(async res => {
    if(res.ok) await cache.put(key, res.clone());
    return res;
  });
  const slow = new Promise((_, no) => setTimeout(no, 5000));   // weak signal: use the saved copy
  try { return await Promise.race([online, slow]); }
  catch(e){ return (await cache.match(key)) || online; }
}
async function savedFirst(req){
  const cache = await caches.open(CACHE), hit = await cache.match(req);
  if(hit) return hit;
  const res = await fetch(req);
  if(res.ok || res.type === 'opaque') cache.put(req, res.clone());
  return res;
}
self.addEventListener('fetch', e => {
  if(e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if(FONTS.includes(url.hostname)) e.respondWith(savedFirst(e.request));
  else if(url.href.startsWith(self.registration.scope)) e.respondWith(newest(e.request));
});
