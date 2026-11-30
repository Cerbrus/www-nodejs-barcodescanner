import { Injectable, inject } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { EMPTY, Observable, catchError, filter, from, map, merge, of, startWith, switchMap, tap } from 'rxjs';

import { APP_CACHE, FILE_LIST, KEEP_FILES_MESSAGE, PAGE_KEY, VERSIONED_FILE } from '../offline-files';
import { EventsService } from './events.service';

const RELOADED_FOR_KEY = 'reloaded-for';
const ENTRY_FILES = 'script[src], link[rel="stylesheet"][href]';
const BUSY_FIELD = 'input, textarea, select';
const OPEN_DIALOG = 'dialog[open]';
const CAMERA_ROUTE = '#/scan';

@Injectable({ providedIn: 'root' })
export class UpdateService {
    private readonly events = inject(EventsService);
    private readonly router = inject(Router);
    private waitingFor?: string;
    private started = false;

    public start(): void {
        if (this.started) {
            return;
        }
        this.started = true;
        void this.keepLoadedFiles();

        const pageChanged = this.router.events.pipe(filter((event) => event instanceof NavigationEnd));

        merge(
            this.events.resumed.pipe(
                startWith(undefined),
                switchMap(() => this.publishedFiles())
            ),
            pageChanged.pipe(
                filter(() => this.waitingFor !== undefined),
                switchMap(() => this.publishedFiles())
            )
        )
            .pipe(switchMap((published) => this.reloadWhenOutdated(published)))
            .subscribe();
    }

    private publishedFiles(): Observable<Array<string>> {
        return from(
            fetch(FILE_LIST, { cache: 'no-store' }).then((response) => (response.ok ? response.json() : []))
        ).pipe(
            map((files: unknown) => (Array.isArray(files) ? files.filter((file) => typeof file === 'string') : [])),
            catchError(() => EMPTY)
        );
    }

    private reloadWhenOutdated(published: Array<string>): Observable<void> {
        const loaded = this.loadedFiles();
        if (!published.length || !loaded.length || loaded.every((file) => published.includes(file))) {
            this.waitingFor = undefined;

            return EMPTY;
        }

        const signature = [...published].sort().join();
        if (sessionStorage.getItem(RELOADED_FOR_KEY) === signature) {
            console.warn('A newer version is published, but reloading did not load it.');

            return EMPTY;
        }
        if (this.busy()) {
            this.waitingFor = signature;

            return EMPTY;
        }

        sessionStorage.setItem(RELOADED_FOR_KEY, signature);

        return this.keepPublishedPage().pipe(tap(() => window.location.reload()));
    }

    private keepPublishedPage(): Observable<void> {
        return from(fetch(PAGE_KEY, { cache: 'no-store' })).pipe(
            switchMap((page) =>
                page.ok
                    ? from(caches.open(APP_CACHE)).pipe(switchMap((cache) => cache.put(PAGE_KEY, page)))
                    : of(undefined)
            ),
            catchError(() => of(undefined))
        );
    }

    private async keepLoadedFiles(): Promise<void> {
        if (!('serviceWorker' in navigator)) {
            return;
        }

        const worker = (await navigator.serviceWorker.ready).active;
        const loaded = performance.getEntriesByType('resource').map((entry) => entry.name);
        worker?.postMessage({ type: KEEP_FILES_MESSAGE, urls: [`${window.location.origin}${PAGE_KEY}`, ...loaded] });
    }

    private loadedFiles(): Array<string> {
        return Array.from(document.querySelectorAll<HTMLScriptElement | HTMLLinkElement>(ENTRY_FILES))
            .map(
                (element) =>
                    new URL(element instanceof HTMLScriptElement ? element.src : element.href, window.location.origin)
            )
            .filter((url) => url.origin === window.location.origin && VERSIONED_FILE.test(url.pathname))
            .map((url) => url.pathname.slice(1));
    }

    private busy(): boolean {
        return (
            document.activeElement?.matches(BUSY_FIELD) === true ||
            document.querySelector(OPEN_DIALOG) !== null ||
            window.location.hash.startsWith(CAMERA_ROUTE)
        );
    }
}
