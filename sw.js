const CACHE_NAME = 'ali-cafe-v21';
const STATIC_ASSETS = [
    '/',
    '/index.html',
    '/menu.html',
    '/admin.html',
    '/captain.html',
    '/kitchen.html',
    '/cashier.html',
    '/offline-setup.html',
    '/login.html',
    '/css/style.css',
    '/css/menu-emenu.css',
    '/css/menu-extra.css',
    '/css/admin.css',
    '/css/admin-upgrade.css',
    '/css/login.css',
    '/js/firebase.js',
    '/js/local-firestore.js',
    '/js/backend-router.js',
    '/js/app.js',
    '/js/menu-emenu.js',
    '/js/menu-reservation.js',
    '/js/admin.js',
    '/js/admin-upgrade.js',
    '/js/admin-tables-orders.js',
    '/js/login.js',
    '/js/modules/auth.js',
    '/js/modules/tables.js',
    '/js/modules/orders.js',
    '/js/modules/sounds.js',
    '/js/modules/extras.js',
    '/js/admin-patch.js',
    '/images/ali-cafe-logo-circular.png',
    '/images/ali-cafe-app-icon.png',
    '/manifest.json'
];

self.addEventListener('install', function (event) {
    event.waitUntil(
        caches.open(CACHE_NAME).then(function (cache) {
            return cache.addAll(STATIC_ASSETS);
        })
    );
    self.skipWaiting();
});

self.addEventListener('activate', function (event) {
    event.waitUntil(
        caches.keys().then(function (keys) {
            return Promise.all(
                keys.filter(function (key) { return key !== CACHE_NAME; })
                    .map(function (key) { return caches.delete(key); })
            );
        })
    );
    self.clients.claim();
});

self.addEventListener('message', function (event) {
    if (event.data && event.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
});

self.addEventListener('fetch', function (event) {
    var request = event.request;
    if (request.method !== 'GET') return;

    var url = new URL(request.url);

    // Skip caching for external domains (Firebase, Google APIs, etc.)
    if (url.hostname !== 'localhost' && url.hostname !== '127.0.0.1' && url.hostname.indexOf('.') !== -1 && url.hostname !== self.location.hostname) {
        event.respondWith(fetch(request).catch(function () {
            if (request.mode === 'navigate') {
                return caches.match('/index.html');
            }
            return new Response('', { status: 503, statusText: 'Offline' });
        }));
        return;
    }

    event.respondWith(
        caches.match(request).then(function (cached) {
            if (cached) return cached;
            return fetch(request).then(function (response) {
                if (response.ok && response.status !== 206 && (url.origin === self.location.origin || url.hostname.includes('fonts'))) {
                    var clone = response.clone();
                    caches.open(CACHE_NAME).then(function (cache) { cache.put(request, clone); });
                }
                return response;
            }).catch(function () {
                if (request.mode === 'navigate') {
                    return caches.match('/index.html');
                }
                return new Response('', { status: 503, statusText: 'Offline' });
            });
        })
    );
});
