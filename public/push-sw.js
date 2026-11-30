// Loaded into the generated service worker (vite.config.ts: workbox.importScripts).
// Shows reminders sent by the `push` Edge Function and opens the app when one is tapped.

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: 'Bearbell', body: event.data ? event.data.text() : '' };
  }
  const title = data.title || 'Bearbell';
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || '',
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      // One notification per kind: a newer one replaces an unread older one.
      tag: data.tag || 'bearbell',
      data: { url: data.url || '/' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const open = windows.find((w) => 'focus' in w);
      if (open) return open.focus();
      return self.clients.openWindow(url);
    }),
  );
});
