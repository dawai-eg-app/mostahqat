/* شيت المستحقات — تخزين أوفلاين، مقتصر على مسار التطبيق فقط */
var CACHE = 'mostahqat-v7';
var ASSETS = [
  './', './index.html', './app.js', './manifest.webmanifest',
  './fonts/NotoSansArabic-Regular.ttf', './fonts/NotoSansArabic-Bold.ttf',
  './icon.svg', './icon-192.png', './icon-512.png', './avatar.jpg'
];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.map(function (k) {
      if (k.indexOf('mostahqat-') === 0 && k !== CACHE) return caches.delete(k);
      return null;
    }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf(self.registration.scope.replace(self.location.origin, '')) !== 0) return;
  if (url.pathname.indexOf('paydate.json') !== -1) return; /* موعد الصرف: دايمًا من الشبكة */
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(function (res) {
      var copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put('./index.html', copy); }).catch(function () {});
      return res;
    }).catch(function () { return caches.match('./index.html'); }));
    return;
  }
  e.respondWith(caches.open(CACHE).then(function (c) {
    return c.match(req, { ignoreSearch: true }).then(function (hit) {
      var net = fetch(req).then(function (res) {
        if (res && res.ok) c.put(req, res.clone()).catch(function () {});
        return res;
      }).catch(function () { return hit || Response.error(); });
      return hit || net;
    });
  }));
});
