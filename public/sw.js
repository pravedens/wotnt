// public/sw.js

self.addEventListener('push', function (event) {
  // Пытаемся прочитать JSON, который пришёл с бэкенда
  const data = event.data ? event.data.json() : {};
  
  const title = data.title || 'Новое уведомление';
  const options = {
    body: data.body || 'Нажмите, чтобы узнать подробнее',
    icon: '/icons/icon-192x192.png',
    data: {
      url: data.url || '/' // Сюда Laravel кладёт ссылку на событие
    }
  };

  // Показываем уведомление
  event.waitUntil(self.registration.showNotification(title, options));
});

// Обработка клика по уведомлению
self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  
  const urlToOpen = event.notification.data.url;
  
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (windowClients) {
      // Если вкладка уже открыта — фокусируемся на ней
      for (let i = 0; i < windowClients.length; i++) {
        const client = windowClients[i];
        if (client.url === urlToOpen && 'focus' in client) {
          return client.focus();
        }
      }
      // Иначе открываем новую
      if (clients.openWindow) {
        return clients.openWindow(urlToOpen);
      }
    })
  );
});