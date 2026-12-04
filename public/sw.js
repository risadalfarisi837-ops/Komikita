// Service worker Komikita.
// - Syarat Chrome buat nawarin "Install app".
// - Menerima push notification (FCM) dan menampilkannya.
// Semua request tetap lewat network, ngga ada cache biar scraper selalu fresh.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});

// Pesan dari server dikirim sebagai data-only: { title, body, url, tag, icon }.
self.addEventListener('push', (event) => {
  let d = {};
  try {
    const p = event.data ? event.data.json() : {};
    d = p.data || p.notification || p || {};
  } catch (e) {
    d = { title: 'Komikita', body: event.data ? event.data.text() : '' };
  }
  const title = d.title || 'Komikita';
  event.waitUntil(self.registration.showNotification(title, {
    body: d.body || '',
    icon: d.icon || '/icon-192.png',
    badge: '/icon-192.png',
    tag: d.tag || undefined,
    data: { url: d.url || '/notifikasi' },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/notifikasi';
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) {
      if ('focus' in c) {
        try { await c.focus(); if ('navigate' in c) await c.navigate(url); return; } catch (e) {}
      }
    }
    await self.clients.openWindow(url);
  })());
});
