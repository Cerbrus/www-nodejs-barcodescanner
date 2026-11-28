const FALLBACK_TITLE = 'Boodschappen';
const ICON = '/assets/icons/icon-192.png';
const STATE_CACHE = 'notification-state';
const PENDING_KEY = '/pending-navigation';
const APP_CACHE = 'app-files-v1';
const PAGE_KEY = '/';
const KEPT_CACHES = [STATE_CACHE, APP_CACHE];
const CACHEABLE_FILE = /\.(?:js|css|png|svg|ico|woff2?|otf|json|webmanifest)$/;
const VERSIONED_FILE = /^\/(?:media\/)?[^/]+-[A-Za-z0-9_-]{8}\.[a-z0-9]+$/;
const FONT_HOST = 'fonts.gstatic.com';
const FILE_LIST = '/app-files.json';
const CHANGELOG = '/assets/changelog.json';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(Promise.all([self.clients.claim(), dropOtherCaches()])));

self.addEventListener('fetch', (event) => {
    const request = event.request;
    const url = new URL(request.url);
    if (request.method !== 'GET') {
        return;
    }

    if (url.origin !== self.location.origin) {
        if (url.hostname === FONT_HOST) {
            event.respondWith(cacheFirst(request));
        }
        return;
    }
    if (url.pathname.startsWith('/api/') || url.pathname === '/sw.js' || url.pathname === FILE_LIST) {
        return;
    }

    if (request.mode === 'navigate') {
        event.respondWith(pageFromCacheThenRefresh(event));
    } else if (url.pathname === CHANGELOG) {
        event.respondWith(networkThenCache(request));
    } else if (VERSIONED_FILE.test(url.pathname)) {
        event.respondWith(cacheFirst(request));
    } else if (CACHEABLE_FILE.test(url.pathname)) {
        event.respondWith(cacheThenRefresh(event));
    }
});

self.addEventListener('message', (event) => {
    if (event.data?.type !== 'keep-files' || !Array.isArray(event.data.urls)) {
        return;
    }

    event.waitUntil(
        listedFiles().then((listed) =>
            keepAll(
                [...event.data.urls, ...listed]
                    .map((address) => new URL(address, self.location.origin))
                    .filter((url) => isKeptFile(url))
            )
        )
    );
});

self.addEventListener('push', (event) => {
    const data = readMessage(event.data ? event.data.json() : {});
    const tasks = [
        self.registration.showNotification(data.title || FALLBACK_TITLE, {
            body: data.body,
            icon: ICON,
            tag: data.tag,
            data: { url: data.url || '/' }
        })
    ];

    if (Number.isFinite(data.badge) && 'setAppBadge' in self.navigator) {
        tasks.push(data.badge ? self.navigator.setAppBadge(data.badge) : self.navigator.clearAppBadge());
    }

    event.waitUntil(Promise.all(tasks));
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const path = event.notification.data?.url || '/';

    event.waitUntil(
        self.caches
            .open(STATE_CACHE)
            .then((cache) => cache.put(PENDING_KEY, new Response(path)))
            .then(() => self.clients.matchAll({ type: 'window', includeUncontrolled: true }))
            .then((windows) => {
                const open = windows[0];
                report(`notification tapped, ${windows.length} open window(s)`);
                if (!open) {
                    return self.clients.openWindow(path);
                }

                open.postMessage({ type: 'navigate' });
                return open.focus();
            })
    );
});

function report(message) {
    return self
        .fetch('/api/v1/logs', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ level: 'info', message })
        })
        .catch(() => undefined);
}

function readMessage(message) {
    const notification = message.notification;
    if (!notification) {
        return message;
    }

    const target = new URL(notification.navigate || '/', self.location.origin);
    return {
        title: notification.title,
        body: notification.body,
        tag: notification.tag,
        url: target.pathname + target.search + target.hash,
        badge: Number(notification.app_badge)
    };
}

function dropOtherCaches() {
    return self.caches
        .keys()
        .then((names) =>
            Promise.all(names.filter((name) => !KEPT_CACHES.includes(name)).map((name) => self.caches.delete(name)))
        );
}

function keep(key, response) {
    if (!response.ok && response.type !== 'opaque') {
        return Promise.resolve(response);
    }

    const copy = response.clone();

    return self.caches
        .open(APP_CACHE)
        .then((cache) => cache.put(key, copy))
        .then(
            () => response,
            () => response
        );
}

function pageFromCacheThenRefresh(event) {
    return self.caches
        .open(APP_CACHE)
        .then((cache) => cache.match(PAGE_KEY))
        .then((cached) => {
            const fresh = self.fetch(event.request).then((response) => keep(PAGE_KEY, response));
            if (!cached) {
                return fresh.catch(() => Response.error());
            }

            event.waitUntil(fresh.catch(() => undefined));

            return cached;
        });
}

function networkThenCache(request) {
    return self
        .fetch(request)
        .then((response) => keep(request, response))
        .catch(() =>
            self.caches
                .open(APP_CACHE)
                .then((cache) => cache.match(request))
                .then((cached) => cached || Response.error())
        );
}

function cacheFirst(request) {
    return self.caches
        .open(APP_CACHE)
        .then((cache) => cache.match(request))
        .then((cached) => cached || self.fetch(request).then((response) => keep(request, response)));
}

function cacheThenRefresh(event) {
    const request = event.request;

    return self.caches
        .open(APP_CACHE)
        .then((cache) => cache.match(request))
        .then((cached) => {
            const fresh = self.fetch(request).then((response) => keep(request, response));
            if (!cached) {
                return fresh;
            }

            event.waitUntil(fresh.catch(() => undefined));

            return cached;
        });
}

function isKeptFile(url) {
    if (url.hostname === FONT_HOST) {
        return true;
    }
    if (
        url.origin !== self.location.origin ||
        url.pathname.startsWith('/api/') ||
        url.pathname === '/sw.js' ||
        url.pathname === FILE_LIST
    ) {
        return false;
    }

    return url.pathname === PAGE_KEY || CACHEABLE_FILE.test(url.pathname);
}

function listedFiles() {
    return self
        .fetch(FILE_LIST, { cache: 'no-store' })
        .then((response) => (response.ok ? response.json() : []))
        .then((files) => (Array.isArray(files) ? files.map((file) => `/${file}`) : []))
        .catch(() => []);
}

function keepAll(urls) {
    return self.caches.open(APP_CACHE).then((cache) =>
        Promise.all(
            urls.map((url) => {
                const key = url.pathname === PAGE_KEY ? PAGE_KEY : url.href;

                return cache.match(key).then((cached) => {
                    if (cached) {
                        return undefined;
                    }

                    return self
                        .fetch(url.href)
                        .then((response) => keep(key, response))
                        .catch(() => undefined);
                });
            })
        )
    );
}
