'use strict';
// 仅缓存《雨眠镇》，同一 GitHub Pages 项目中的其他游戏不受影响。
const cacheKey = 'gptgamelab:sky-post:v2';
const resources = new Set([
  'sky-post.html', 'sky-post.webmanifest', 'sky-post.zh.webmanifest',
  'sky-post-192.png', 'sky-post-512.png'
].map(path => new URL(path, self.location.href).href));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheKey);
    await cache.addAll(Array.from(resources, url => new Request(url, {cache: 'reload'})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('gptgamelab:sky-post:') && k !== cacheKey)
      .map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  url.search = '';
  url.hash = '';
  if (!resources.has(url.href)) return;
  // 先获取线上版本。网络不可用时，带版本参数的链接也能打开已保存的游戏。
  const online = fetch(request, {cache: 'no-cache'});
  event.waitUntil(online.then(response => {
    if (!response.ok || response.redirected) return;
    const copy = response.clone();
    return caches.open(cacheKey).then(cache => cache.put(url.href, copy));
  }).catch(() => {}));
  event.respondWith((async () => {
    const response = await online.catch(() => null);
    if (response && response.ok) return response;
    const cached = await caches.match(url.href, {cacheName: cacheKey});
    return cached || response || Response.error();
  })());
});
