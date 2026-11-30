import {
    APP_CACHE,
    FILE_LIST,
    KEEP_FILES_MESSAGE,
    NAVIGATE_MESSAGE,
    PAGE_KEY,
    PENDING_KEY,
    STATE_CACHE,
    VERSIONED_FILE,
    WORKER_URL
} from '../app/offline-files';

const ICON = '/assets/icons/icon-192.png';
const KEPT_CACHES = [STATE_CACHE, APP_CACHE];
const CACHEABLE_FILE = /\.(?:js|css|png|svg|ico|woff2?|otf|json|webmanifest)$/;
const MEDIA_FOLDER = '/media/';
const FONT_HOST = 'fonts.gstatic.com';
const CHANGELOG = '/assets/changelog.json';
const API_PATH = '/api/';
const LOG_URL = '/api/v1/logs';

interface WaitingEvent {
    waitUntil(work: Promise<unknown>): void;
}

interface FetchingEvent extends WaitingEvent {
    request: Request;
    respondWith(response: Promise<Response>): void;
}

interface KeepFilesEvent extends WaitingEvent {
    data?: { type?: string; urls?: unknown };
}

interface PushMessage {
    title?: string;
    body?: string;
    tag?: string;
    url?: string;
    badge?: number;
    notification?: { title?: string; body?: string; tag?: string; navigate?: string; app_badge?: string };
}

interface PushEvent extends WaitingEvent {
    data?: { json(): PushMessage } | null;
}

interface NotificationClickEvent extends WaitingEvent {
    notification: { close(): void; data?: { url?: string } };
}

interface WindowClient {
    postMessage(message: unknown): void;
    focus(): Promise<unknown>;
}

export interface WorkerScope {
    location: { origin: string };
    caches: CacheStorage;
    clients: {
        claim(): Promise<void>;
        matchAll(options: { type: 'window'; includeUncontrolled: boolean }): Promise<ReadonlyArray<WindowClient>>;
        openWindow(url: string): Promise<unknown>;
    };
    registration: { showNotification(title: string, options: NotificationOptions): Promise<void> };
    navigator: { setAppBadge?(count: number): Promise<void>; clearAppBadge?(): Promise<void> };
    fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
    skipWaiting(): unknown;
    addEventListener(type: 'install' | 'activate', listener: (event: WaitingEvent) => void): void;
    addEventListener(type: 'fetch', listener: (event: FetchingEvent) => void): void;
    addEventListener(type: 'message', listener: (event: KeepFilesEvent) => void): void;
    addEventListener(type: 'push', listener: (event: PushEvent) => void): void;
    addEventListener(type: 'notificationclick', listener: (event: NotificationClickEvent) => void): void;
}

export function startServiceWorker(scope: WorkerScope): void {
    const worker = new OfflineWorker(scope);

    scope.addEventListener('install', () => scope.skipWaiting());
    scope.addEventListener('activate', (event) =>
        event.waitUntil(Promise.all([scope.clients.claim(), worker.dropOtherCaches()]))
    );
    scope.addEventListener('fetch', (event) => worker.route(event));
    scope.addEventListener('message', (event) => worker.receive(event));
    scope.addEventListener('push', (event) => worker.notify(event));
    scope.addEventListener('notificationclick', (event) => worker.open(event));
}

class OfflineWorker {
    constructor(private readonly scope: WorkerScope) {}

    public route(event: FetchingEvent): void {
        const request = event.request;
        const url = new URL(request.url);
        if (request.method !== 'GET') {
            return;
        }

        if (url.origin !== this.scope.location.origin) {
            if (url.hostname === FONT_HOST) {
                event.respondWith(this.cacheFirst(request));
            }
            return;
        }
        if (this.isUntouched(url)) {
            return;
        }

        if (request.mode === 'navigate') {
            event.respondWith(this.pageFromCacheThenRefresh(event));
        } else if (url.pathname === CHANGELOG) {
            event.respondWith(this.networkThenCache(request));
        } else if (VERSIONED_FILE.test(url.pathname)) {
            event.respondWith(this.cacheFirst(request));
        } else if (CACHEABLE_FILE.test(url.pathname)) {
            event.respondWith(this.cacheThenRefresh(event));
        }
    }

    public receive(event: KeepFilesEvent): void {
        const urls = event.data?.urls;
        if (event.data?.type !== KEEP_FILES_MESSAGE || !Array.isArray(urls)) {
            return;
        }

        event.waitUntil(
            this.listedFiles().then((listed) => {
                const kept = [...urls, ...listed]
                    .map((address) => new URL(String(address), this.scope.location.origin))
                    .filter((url) => this.isKeptFile(url));

                return this.keepAll(kept).then(() => (listed.length ? this.dropOutdated(kept) : undefined));
            })
        );
    }

    public notify(event: PushEvent): void {
        const data = this.readMessage(event.data ? event.data.json() : {});
        const tasks: Array<Promise<unknown>> = [
            this.scope.registration.showNotification(data.title ?? '', {
                body: data.body,
                icon: ICON,
                tag: data.tag,
                data: { url: data.url || '/' }
            })
        ];

        const { setAppBadge, clearAppBadge } = this.scope.navigator;
        if (Number.isFinite(data.badge) && setAppBadge && clearAppBadge) {
            tasks.push(
                data.badge
                    ? setAppBadge.call(this.scope.navigator, data.badge as number)
                    : clearAppBadge.call(this.scope.navigator)
            );
        }

        event.waitUntil(Promise.all(tasks));
    }

    public open(event: NotificationClickEvent): void {
        event.notification.close();
        const path = event.notification.data?.url || '/';

        event.waitUntil(
            this.scope.caches
                .open(STATE_CACHE)
                .then((cache) => cache.put(PENDING_KEY, new Response(path)))
                .then(() => this.scope.clients.matchAll({ type: 'window', includeUncontrolled: true }))
                .then((windows) => {
                    const open = windows[0];
                    void this.report(`notification tapped, ${windows.length} open window(s)`);
                    if (!open) {
                        return this.scope.clients.openWindow(path);
                    }

                    open.postMessage({ type: NAVIGATE_MESSAGE });
                    return open.focus();
                })
        );
    }

    public dropOtherCaches(): Promise<unknown> {
        return this.scope.caches
            .keys()
            .then((names) =>
                Promise.all(
                    names.filter((name) => !KEPT_CACHES.includes(name)).map((name) => this.scope.caches.delete(name))
                )
            );
    }

    private isUntouched(url: URL): boolean {
        return url.pathname.startsWith(API_PATH) || url.pathname === WORKER_URL || url.pathname === FILE_LIST;
    }

    private report(message: string): Promise<unknown> {
        return this.scope
            .fetch(LOG_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ level: 'info', message })
            })
            .catch(() => undefined);
    }

    private readMessage(message: PushMessage): PushMessage {
        const notification = message.notification;
        if (!notification) {
            return message;
        }

        const target = new URL(notification.navigate || '/', this.scope.location.origin);
        return {
            title: notification.title,
            body: notification.body,
            tag: notification.tag,
            url: target.pathname + target.search + target.hash,
            badge: Number(notification.app_badge)
        };
    }

    private keep(key: RequestInfo, response: Response): Promise<Response> {
        if (!response.ok && response.type !== 'opaque') {
            return Promise.resolve(response);
        }

        const copy = response.clone();

        return this.scope.caches
            .open(APP_CACHE)
            .then((cache) => cache.put(key, copy))
            .then(
                () => response,
                () => response
            );
    }

    private pageFromCacheThenRefresh(event: FetchingEvent): Promise<Response> {
        return this.scope.caches
            .open(APP_CACHE)
            .then((cache) => cache.match(PAGE_KEY))
            .then((cached) => {
                const fresh = this.scope.fetch(event.request).then((response) => this.keep(PAGE_KEY, response));
                if (!cached) {
                    return fresh.catch(() => Response.error());
                }

                event.waitUntil(fresh.catch(() => undefined));

                return cached;
            });
    }

    private networkThenCache(request: Request): Promise<Response> {
        return this.scope
            .fetch(request)
            .then((response) => this.keep(request, response))
            .catch(() =>
                this.scope.caches
                    .open(APP_CACHE)
                    .then((cache) => cache.match(request))
                    .then((cached) => cached || Response.error())
            );
    }

    private cacheFirst(request: Request): Promise<Response> {
        return this.scope.caches
            .open(APP_CACHE)
            .then((cache) => cache.match(request))
            .then((cached) => cached || this.scope.fetch(request).then((response) => this.keep(request, response)));
    }

    private cacheThenRefresh(event: FetchingEvent): Promise<Response> {
        const request = event.request;

        return this.scope.caches
            .open(APP_CACHE)
            .then((cache) => cache.match(request))
            .then((cached) => {
                const fresh = this.scope.fetch(request).then((response) => this.keep(request, response));
                if (!cached) {
                    return fresh;
                }

                event.waitUntil(fresh.catch(() => undefined));

                return cached;
            });
    }

    private isKeptFile(url: URL): boolean {
        if (url.hostname === FONT_HOST) {
            return true;
        }
        if (url.origin !== this.scope.location.origin || this.isUntouched(url)) {
            return false;
        }

        return url.pathname === PAGE_KEY || CACHEABLE_FILE.test(url.pathname);
    }

    private listedFiles(): Promise<Array<string>> {
        return this.scope
            .fetch(FILE_LIST, { cache: 'no-store' })
            .then((response) => (response.ok ? response.json() : []))
            .then((files: unknown) => (Array.isArray(files) ? files.map((file) => `/${file}`) : []))
            .catch(() => []);
    }

    private keepAll(urls: Array<URL>): Promise<unknown> {
        return this.scope.caches.open(APP_CACHE).then((cache) =>
            Promise.all(
                urls.map((url) => {
                    const key = url.pathname === PAGE_KEY ? PAGE_KEY : url.href;

                    return cache.match(key).then((cached) =>
                        cached
                            ? undefined
                            : this.scope
                                  .fetch(url.href)
                                  .then((response) => this.keep(key, response))
                                  .catch(() => undefined)
                    );
                })
            )
        );
    }

    private dropOutdated(kept: Array<URL>): Promise<unknown> {
        const keptPaths = new Set(kept.map((url) => url.pathname));

        return this.scope.caches.open(APP_CACHE).then((cache) =>
            cache.keys().then((requests) =>
                Promise.all(
                    requests
                        .map((request) => new URL(request.url, this.scope.location.origin))
                        .filter(
                            (url) =>
                                url.origin === this.scope.location.origin &&
                                VERSIONED_FILE.test(url.pathname) &&
                                !url.pathname.startsWith(MEDIA_FOLDER) &&
                                !keptPaths.has(url.pathname)
                        )
                        .map((url) => cache.delete(url.href))
                )
            )
        );
    }
}
