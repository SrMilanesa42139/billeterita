// Se carga dentro del service worker (workbox importScripts): muestra las notificaciones de débitos.
self.addEventListener('push', (evento) => {
  let datos = {};
  try {
    datos = evento.data ? evento.data.json() : {};
  } catch {
    datos = { texto: evento.data ? evento.data.text() : '' };
  }
  const titulo = datos.titulo || 'Billeterita';
  evento.waitUntil(
    self.registration.showNotification(titulo, {
      body: datos.texto || '',
      icon: 'pwa-192.png',
      badge: 'pwa-192.png',
      tag: datos.tag || undefined,
      data: { url: datos.url || './#/debitos' },
    }),
  );
});

self.addEventListener('notificationclick', (evento) => {
  evento.notification.close();
  const destino = new URL(evento.notification.data?.url || './', self.registration.scope).href;
  evento.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((ventanas) => {
      for (const v of ventanas) {
        if (v.url.startsWith(self.registration.scope) && 'focus' in v) {
          v.navigate(destino);
          return v.focus();
        }
      }
      return self.clients.openWindow(destino);
    }),
  );
});
