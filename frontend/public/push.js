self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = {
      title: 'RedRec',
      body: event.data ? event.data.text() : ''
    };
  }

  const taskUrl = payload.data?.url || '/dashboard';
  event.waitUntil(
    self.registration.showNotification(payload.title || 'RedRec', {
      body: payload.body || '',
      dir: 'rtl',
      lang: 'ar',
      icon: '/assets/icon.png',
      badge: '/assets/icon.png',
      tag: payload.tag || 'redrec-notification',
      renotify: true,
      data: {
        ...payload.data,
        url: taskUrl
      }
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = new URL(
    event.notification.data?.url || '/dashboard',
    self.location.origin
  );

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true
      });
      for (const client of windows) {
        if (new URL(client.url).origin === targetUrl.origin) {
          await client.navigate(targetUrl.href);
          return client.focus();
        }
      }
      return self.clients.openWindow(targetUrl.href);
    })()
  );
});
