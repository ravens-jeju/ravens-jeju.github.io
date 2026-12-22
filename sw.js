/* 레이븐스 구단 운영실: 폰 알림을 받아 보여준다 */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch { /* 풀지 못한 알림도 그냥 넘기지 않는다. 아이폰은 보이지 않는 알림이 쌓이면 알림을 끊는다 */ }
  e.waitUntil(self.registration.showNotification(d.t || '새 알림이 있습니다', { body: d.b || '앱을 열어 확인해 주세요.', icon: 'icon.png', badge: 'icon.png', tag: d.k || 'jw', renotify: true, data: { go: d.g || '' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const go = e.notification.data?.go || '';
  e.waitUntil((async () => {
    const l = await self.clients.matchAll({ type: 'window', includeUncontrolled: true }), c = l.find(x => x.url.startsWith(self.registration.scope));
    if (c) { c.postMessage({ go: go }); await c.focus().catch(() => 0); } else await self.clients.openWindow(self.registration.scope + (go ? '#' + encodeURIComponent(go) : ''));
  })());
});
