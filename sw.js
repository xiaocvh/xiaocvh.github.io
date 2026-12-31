// 过渡用 Service Worker：清掉旧版 py3-handbook 的离线缓存后立即注销自己，
// 之后页面直接走网络，不再被旧缓存拦截。
self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.map((key) => caches.delete(key)));
    await self.clients.claim();
    await self.registration.unregister();
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      try { await client.navigate(client.url); } catch (e) { /* 忽略无法刷新的页面 */ }
    }
  })());
});
