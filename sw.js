/* 레이븐즈 구단 운영실: 폰 알림을 받아 보여주고, 신호가 없을 때도 앱이 열리게 화면을 보관한다 */
const KEEP = 'rv-1', HOME = self.registration.scope;
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(KEEP).then(c => c.add(new Request(HOME, { cache: 'no-cache' }))).catch(() => 0)); /* 보관을 못 해도 알림은 켜져야 한다 */ });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k !== KEEP).map(k => caches.delete(k)))).then(() => self.clients.claim())));
/* 앱 화면은 언제나 새것을 먼저 받는다. 4초 안에 못 받거나 신호가 없으면 보관한 것을 연다. 글꼴과 아이콘은 보관한 것을 먼저 쓴다. 서버(구글)와 주고받는 자료는 건드리지 않는다 */
const FONT = /^https:\/\/(cdn\.jsdelivr\.net\/npm\/(galmuri|pretendard)|fonts\.(googleapis|gstatic)\.com)/;
self.addEventListener('fetch', e => {
  const q = e.request; if (q.method !== 'GET') return; const u = new URL(q.url);
  if (q.mode === 'navigate' && u.href.split(/[?#]/)[0].replace(/index\.html$/, '') === HOME) {
    const old = () => caches.match(HOME), net = fetch(q).then(r => { if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(KEEP).then(c => c.put(HOME, k)).catch(() => 0)); } return r; });
    e.waitUntil(net.catch(() => 0)); e.respondWith(new Promise((ok, no) => { const t = setTimeout(async () => { const r = await old(); if (r) ok(r); }, 4000); net.then(r => { clearTimeout(t); ok(r); }, async x => { clearTimeout(t); const r = await old(); r ? ok(r) : no(x); }); })); return;
  }
  const own = u.origin === location.origin && /\.(png|json)$/.test(u.pathname); if (!own && !FONT.test(q.url)) return;
  const net = () => fetch(q).then(r => { if (r.ok || r.type === 'opaque') { const k = r.clone(); e.waitUntil(caches.open(KEEP).then(c => c.put(q, k)).catch(() => 0)); } return r; });
  e.respondWith(caches.match(q).then(r => { if (!r) return net(); if (own) e.waitUntil(net().catch(() => 0)); return r; }));
});
/* 홈 화면 아이콘의 숫자: 앱이 적어 둔 미확인 알림에 새로 온 것을 더한다. 같은 일을 다시 알린 것은 한 번만 센다. 앱을 열면 앱이 다시 맞춘다 */
const BDG = HOME + 'badge9'; let bq = Promise.resolve();
const bdgAdd = k => bq = bq.then(async () => { const c = await caches.open(KEEP), r = await c.match(BDG), l = r ? await r.json() : []; if (!l.includes(k)) { l.push(k); await c.put(BDG, new Response(JSON.stringify(l))); } await self.navigator.setAppBadge?.(l.length); }).catch(() => 0);
/* 알림의 모양: 종류마다 앞에 그림글자를 붙이고 길게 떤다. 큰 그림, 단추, 떨림은 안드로이드에서만 나온다 */
const EMO = { notice: '📢', new: '📣', vote: '⚾', line: '📋', mvp: '🏆', game: '📅', fee: '💰', rec: '🏅', staff: '🔔', safe: '🔐' };
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch { /* 풀지 못한 알림도 그냥 넘기지 않는다. 아이폰은 보이지 않는 알림이 쌓이면 알림을 끊는다 */ }
  e.waitUntil(self.registration.showNotification((EMO[d.y] ? EMO[d.y] + ' ' : '') + (d.t || '새 알림이 있습니다'), { body: d.b || '앱을 열어 확인해 주세요.', icon: 'icon.png', badge: 'badge.png', tag: d.k || 'jw', renotify: true, vibrate: [300, 150, 300, 150, 600], requireInteraction: ['new', 'vote', 'notice'].includes(d.y), timestamp: Date.now(), ...(['new', 'vote'].includes(d.y) ? { image: 'push-vote.png', actions: [{ action: 'go', title: '지금 답하기' }] } : d.g ? { actions: [{ action: 'go', title: '열어 보기' }] } : {}), data: { go: d.g || '' } })
    .then(() => bdgAdd(/^(vote|line|mvp|fee|post):/.test(d.g || '') ? d.g : 'k:' + (d.k || 'jw')))
    .then(() => self.clients.matchAll({ type: 'window' })).then(l => l.forEach(c => c.postMessage({ n: 1, t: d.t || '', b: d.b || '', g: d.g || '', y: d.y || '' }))));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const go = e.notification.data?.go || '';
  e.waitUntil((async () => {
    const l = await self.clients.matchAll({ type: 'window', includeUncontrolled: true }), c = l.find(x => x.url.startsWith(self.registration.scope));
    if (c) { c.postMessage({ go: go }); await c.focus().catch(() => 0); } else await self.clients.openWindow(self.registration.scope + (go ? '#' + encodeURIComponent(go) : ''));
  })());
});
