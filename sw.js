/* شيت المستحقات — تخزين أوفلاين، مقتصر على مسار التطبيق فقط */
var CACHE = 'mostahqat-v17';
var ASSETS = [
  './', './index.html', './app.js', './app-v13.js', './manifest.webmanifest',
  './fonts/NotoSansArabic-Regular.ttf', './fonts/NotoSansArabic-Bold.ttf',
  './icon.svg', './icon-192.png', './icon-512.png', './avatar.jpg'
];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(ASSETS.map(function (u) { return c.add(u).catch(function () { return null; }); }));
  }).then(function () { return self.skipWaiting(); }));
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
    e.respondWith(new Promise(function (resolve) {
      var done = false;
      var t = setTimeout(function () {
        if (done) return;
        done = true;
        caches.match('./index.html').then(function (hit) { resolve(hit || fetch(req)); }).catch(function () { resolve(fetch(req)); });
      }, 4000);
      fetch(req).then(function (res) {
        if (done) return;
        done = true;
        clearTimeout(t);
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put('./index.html', copy); }).catch(function () {});
        resolve(res);
      }).catch(function () {
        if (done) return;
        done = true;
        clearTimeout(t);
        caches.match('./index.html').then(function (hit) { resolve(hit || Response.error()); }).catch(function () { resolve(Response.error()); });
      });
    }));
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

/* ===== Web Push مباشر (VAPID) — نفس الـservice worker بتاع التطبيق ===== */
self.addEventListener('push', function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { body: (e.data && e.data.text && e.data.text()) || '' }; }
  var title = d.title || 'شيت المستحقات';
  e.waitUntil(self.registration.showNotification(title, {
    body: d.body || 'المرتب نزل',
    icon: './icon-192.png',
    badge: './icon-192.png',
    dir: 'rtl',
    lang: 'ar',
    tag: d.tag || 'payday',
    renotify: true,
    data: { url: d.url || './' }
  }));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var target = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].url.indexOf(self.registration.scope) === 0) { return list[i].focus(); }
    }
    return self.clients.openWindow(target);
  }));
});
