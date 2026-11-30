import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';

import { FakeEvents, FakeStore, click, draft, fakeEvents, fakeStore, item, texts, type } from '../../testing/fakes';
import { TranslateTesting } from '../../testing/translate';
import { Scan } from '../models';
import { ApiService } from '../services/api.service';
import { AuthService } from '../services/auth.service';
import { EventsService } from '../services/events.service';
import { RecipeStore } from '../services/recipe.store';
import { ShoppingStore } from '../services/shopping.store';
import { CatalogPage } from './catalog/catalog.page';
import { HistoryPage } from './history/history.page';
import { InboxPage } from './inbox/inbox.page';
import { LogPage } from './log/log.page';
import { LoginPage } from './login/login.page';
import { SoundsPage } from './sounds/sounds.page';

const scan = (id: number, result: Scan['result'], extra: Partial<Scan> = {}): Scan => ({
    id,
    code: `871040000000${id}`,
    source: 'handheld',
    result,
    createdAt: '2026-11-13T10:00:00.000Z',
    ...extra
});
const SOUNDS = {
    events: [{ event: 'added', soundId: 'blip', steps: [] }],
    sounds: [{ id: 'blip', tune: false, blocks: [{ kind: 'beep', ms: 50, hz: 2093 }], steps: [] }]
};

describe('the smaller pages', () => {
    let store: FakeStore;
    let events: FakeEvents;
    let page: HTMLElement;
    const owner = signal(false);
    const api = {
        iconsUrl: '/icons',
        getIcons: () => of([]),
        getBarcode: vi.fn(() => of({ code: '8710400000001', scanCount: 1, suggestions: [] })),
        getScans: vi.fn(),
        undoScan: vi.fn(() => of({})),
        getLogs: vi.fn(),
        getFeedbackSettings: vi.fn(),
        setFeedbackSound: vi.fn(),
        testSound: vi.fn(() => of(undefined))
    };

    const open = async <T>(
        component: new () => T,
        inputs: Record<string, unknown> = {}
    ): Promise<ComponentFixture<T>> => {
        const fixture = TestBed.createComponent(component);
        for (const [name, value] of Object.entries(inputs)) {
            fixture.componentRef.setInput(name, value);
        }
        page = fixture.nativeElement as HTMLElement;
        await settle(fixture);

        return fixture;
    };
    const settle = async (fixture: ComponentFixture<unknown>): Promise<void> => {
        fixture.detectChanges();
        await vi.advanceTimersByTimeAsync(250);
        fixture.detectChanges();
    };

    beforeEach(() => {
        vi.useFakeTimers();
        vi.clearAllMocks();
        owner.set(false);
        store = fakeStore([item(1, 'Melk'), item(2, 'Karnemelk'), item(3, 'Brood', 'brood-gebak')]);
        events = fakeEvents();
        api.getScans.mockReturnValue(of([]));
        api.getLogs.mockReturnValue(of([]));
        api.getFeedbackSettings.mockReturnValue(of(SOUNDS));
        api.setFeedbackSound.mockReturnValue(of(SOUNDS));
        TestBed.configureTestingModule({
            imports: [TranslateTesting],
            providers: [
                provideRouter([]),
                { provide: ShoppingStore, useValue: store },
                { provide: RecipeStore, useValue: store.recipeStore },
                { provide: EventsService, useValue: events },
                { provide: ApiService, useValue: api },
                { provide: AuthService, useValue: { loginUrl: '/api/v1/auth/google', owner } }
            ]
        });
    });

    afterEach(() => vi.useRealTimers());

    describe('inbox', () => {
        it('lists the unnamed barcodes with the first suggestion as title, and says so when there are none', async () => {
            const fixture = await open(InboxPage);
            expect(texts(page, '.empty')).toEqual(['inbox.empty']);

            store.inbox.set([
                {
                    code: '8710400000001',
                    scanCount: 2,
                    suggestions: [{ connectorId: 'ah', title: 'AH Melk', imageUrl: 'https://img.example/melk.jpg' }]
                },
                { code: '8710400000002', scanCount: 1 }
            ]);
            await settle(fixture);

            expect(texts(page, 'button.card .font-semibold')).toEqual(['AH Melk', 'inbox.unknownProduct']);
            expect(page.querySelectorAll('button.card img').length).toBe(1);
        });

        it('offers a scanned recipe it does not know: save opens it for editing, ignore drops it', async () => {
            store.recipeStore.offers.set([
                {
                    id: 3,
                    name: 'Soep',
                    createdAt: '2026-11-23T16:00:00.000Z',
                    products: 4,
                    unknown: [99],
                    nameTaken: false
                },
                { id: 4, name: 'Vla', createdAt: '2026-11-23T16:01:00.000Z', products: 2, unknown: [], nameTaken: true }
            ]);
            store.recipeStore.saveOffer.mockReturnValue(
                of({ id: 12, name: 'Soep', description: '', category: 'other', ingredients: [] })
            );
            const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
            await open(InboxPage);

            expect(texts(page, '.offer .font-semibold')).toEqual(['Soep', 'Vla']);
            expect(texts(page, '.offer')[0]).toContain('inbox.recipeUnknown');
            expect(texts(page, '.offer')[1]).toContain('inbox.recipeNameTaken');
            expect(page.querySelector('.empty')).toBeNull();
            expect(
                Array.from(
                    page.querySelectorAll<HTMLButtonElement>('.offer button.primary'),
                    (button) => button.disabled
                )
            ).toEqual([false, true]);

            click(page, '.offer button.primary', 0);

            expect(store.recipeStore.saveOffer).toHaveBeenCalledWith(3);
            expect(navigate).toHaveBeenCalledWith(['/recipes', 12], { queryParams: { edit: true } });

            click(page, '.offer button:not(.primary)', 1);

            expect(store.recipeStore.dropOffer).toHaveBeenCalledWith(4);
        });

        it('lists the draft products for the owner only, each as a link to its product page', async () => {
            store.items.set([item(1, 'Melk'), draft(4, 'Saffraan', 'dranken')]);
            const fixture = await open(InboxPage);

            expect(page.querySelector('a.draft')).toBeNull();
            expect(texts(page, '.empty')).toEqual(['inbox.empty']);

            owner.set(true);
            await settle(fixture);

            expect(texts(page, 'a.draft')).toEqual(['SSaffraanDrankenchevron_right']);
            expect(page.querySelector('a.draft')?.getAttribute('href')).toBe('/catalog/4');
            expect(page.querySelector('.empty')).toBeNull();
        });

        it('opens the naming prompt for a tapped barcode and closes it again', async () => {
            store.inbox.set([{ code: '8710400000001', scanCount: 1 }]);
            const fixture = await open(InboxPage);

            click(page, 'button.card');
            await settle(fixture);
            expect(api.getBarcode).toHaveBeenCalledWith('8710400000001');
            expect(page.querySelector('app-naming-prompt')).not.toBeNull();

            click(page, 'app-naming-prompt .mt-4 button.btn');
            await settle(fixture);
            expect(page.querySelector('app-naming-prompt')).toBeNull();
        });
    });

    describe('catalog', () => {
        it('lists the sections closed with their number of products, and opens one on a tap', async () => {
            const fixture = await open(CatalogPage);
            expect(texts(page, 'section .font-semibold')).toEqual(['Brood', 'Zuivel']);
            expect(texts(page, 'section .muted.text-sm')).toEqual(['1', '2']);
            expect(page.querySelector('app-item-tile')).toBeNull();

            click(page, 'section button', 1);
            await settle(fixture);
            expect(texts(page, '.name')).toEqual(['Melk', 'Karnemelk']);

            click(page, 'section button', 1);
            await settle(fixture);
            expect(page.querySelector('app-item-tile')).toBeNull();
        });

        it('marks a draft product on its tile', async () => {
            store.items.set([item(1, 'Melk'), draft(4, 'Saffraan')]);
            const fixture = await open(CatalogPage);
            type(page, 'input', 'a');
            await settle(fixture);

            expect(texts(page, '.name')).toContain('Saffraan');
            expect(page.querySelectorAll('.draft-mark').length).toBe(1);
            expect(page.querySelector('.draft-mark')?.getAttribute('aria-label')).toBe('item.draft');
        });

        it('opens every section with a match while searching, and says so when nothing matches', async () => {
            const fixture = await open(CatalogPage);
            type(page, 'input', 'karne');
            await settle(fixture);
            expect(texts(page, '.name')).toEqual(['Karnemelk']);

            type(page, 'input', 'zzz');
            await settle(fixture);
            expect(texts(page, '.empty')).toEqual(['catalog.noResults']);

            click(page, '.clear-button');
            await settle(fixture);
            expect(texts(page, 'section .font-semibold').length).toBe(2);
        });

        it('says loading before the products are there, and goes to a tapped product', async () => {
            store.loaded.set(false);
            store.items.set([]);
            const fixture = await open(CatalogPage);
            expect(texts(page, '.empty')).toEqual(['common.loading']);

            store.items.set([item(7, 'Kwark')]);
            const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
            type(page, 'input', 'kwark');
            await settle(fixture);
            click(page, 'button.tile');

            expect(navigate).toHaveBeenCalledWith(['/catalog', 7]);
        });
    });

    describe('history', () => {
        it('lists the scans with product name, source and result, and greys out an undone one', async () => {
            api.getScans.mockReturnValue(
                of([
                    scan(1, 'added', { catalogItemId: 1, source: 'phone', note: 'vol' }),
                    scan(2, 'needs_name'),
                    scan(3, 'incremented', { catalogItemId: 1, undoneAt: '2026-11-13T10:01:00.000Z' })
                ])
            );
            await open(HistoryPage);

            expect(texts(page, '.card .font-semibold')).toEqual(['Melk (vol)', 'inbox.unknownProduct', 'Melk']);
            expect(texts(page, '.card > app-icon')).toEqual(['smartphone', 'barcode_reader', 'barcode_reader']);
            expect(texts(page, '.pill')).toEqual([
                'history.result.added',
                'history.result.needs_name',
                'history.result.undone'
            ]);
            expect(page.querySelectorAll('.card.opacity-50').length).toBe(1);
        });

        it('shows a recipe as one line with its name and where it came from, and its products on a tap', async () => {
            api.getScans.mockReturnValue(
                of([
                    scan(1, 'recipe', {
                        source: 'app',
                        title: 'Pannenkoeken',
                        changes: [
                            { catalogItemId: 1, note: 'vol', quantity: 2 },
                            { catalogItemId: 99, note: '', quantity: 1 }
                        ]
                    }),
                    scan(2, 'recipe_partial', { title: 'Soep', changes: [], undoneAt: '2026-11-13T10:01:00.000Z' })
                ])
            );
            const fixture = await open(HistoryPage);

            expect(texts(page, '.disclosure .font-semibold')).toEqual(['Pannenkoeken', 'Soep']);
            expect(texts(page, '.disclosure > app-icon:first-child')).toEqual(['menu_book', 'barcode_reader']);
            expect(texts(page, '.pill')).toEqual(['history.result.recipe', 'history.result.undone']);
            expect(page.querySelector('.changes')).toBeNull();

            click(page, '.disclosure');
            await settle(fixture);
            expect(texts(page, '.changes li')).toEqual(['Melk (vol) × 2', 'inbox.unknownProduct × 1']);

            click(page, '.disclosure');
            await settle(fixture);
            expect(page.querySelector('.changes')).toBeNull();
        });

        it('marks a scan whose barcode is unnamed and whose lookup failed, and opens the naming prompt for it', async () => {
            store.inbox.set([
                { code: '8710400000002', scanCount: 1, lookupFailed: ['ah', 'off'] },
                { code: '8710400000003', scanCount: 1, lookupFailed: [] }
            ]);
            api.getScans.mockReturnValue(
                of([scan(1, 'added', { catalogItemId: 1 }), scan(2, 'needs_name'), scan(3, 'needs_name')])
            );
            const fixture = await open(HistoryPage);

            const marked = page.querySelectorAll('button.lookup-failed');
            expect(marked.length).toBe(1);
            expect(marked[0].getAttribute('aria-label')).toBe('history.lookupFailed');
            expect(page.querySelector('app-naming-prompt')).toBeNull();

            click(page, 'button.lookup-failed');
            await settle(fixture);
            expect(api.getBarcode).toHaveBeenCalledWith('8710400000002');
            expect(page.querySelector('app-naming-prompt')).not.toBeNull();
        });

        it('says loading, then that there are no scans, and offers no undo then', async () => {
            const fixture = TestBed.createComponent(HistoryPage);
            page = fixture.nativeElement as HTMLElement;
            fixture.detectChanges();
            expect(texts(page, '.empty')).toEqual(['common.loading']);

            await settle(fixture);
            expect(texts(page, '.empty')).toEqual(['history.empty']);
            expect((page.querySelector('button.btn') as HTMLButtonElement).disabled).toBe(true);
        });

        it('undoes the last scan, reloads the list and the history, and has nothing to undo among ignored or undone scans', async () => {
            api.getScans.mockReturnValue(of([scan(1, 'added')]));
            const fixture = await open(HistoryPage);
            api.getScans.mockReturnValue(
                of([scan(1, 'added', { undoneAt: '2026-11-13T10:01:00.000Z' }), scan(2, 'ignored')])
            );

            click(page, 'button.btn');
            await settle(fixture);

            expect(api.undoScan).toHaveBeenCalledTimes(1);
            expect(store.refreshListAndInbox).toHaveBeenCalledTimes(1);
            expect((page.querySelector('button.btn') as HTMLButtonElement).disabled).toBe(true);
        });

        it('reloads when a scan comes in', async () => {
            const fixture = await open(HistoryPage);
            events.emit('scan', {});
            await settle(fixture);

            expect(api.getScans).toHaveBeenCalledTimes(2);
        });
    });

    describe('log', () => {
        it('shows the lines with time, source and level, adds new ones as they come, and shows the connection', async () => {
            api.getLogs.mockReturnValue(
                of([{ id: 1, time: '2026-11-13T10:00:00.000Z', source: 'app', level: 'info', message: 'started' }])
            );
            const fixture = await open(LogPage);
            expect(texts(page, '.message')).toEqual(['started']);
            expect(texts(page, '.status')).toEqual(['log.live']);
            expect(texts(page, '.title')).toEqual(['log.window']);

            events.emit('log', {
                id: 2,
                time: '2026-11-13T10:00:01.000Z',
                source: 'agent',
                level: 'warning',
                message: 'scanner gone'
            });
            events.connected.set(false);
            await settle(fixture);

            expect(texts(page, '.message')).toEqual(['started', 'scanner gone']);
            expect(page.querySelector('.line.warning .source.agent')).not.toBeNull();
            expect(texts(page, '.status')).toEqual(['log.disconnected']);
        });

        it('says so when the log is empty, and keeps at most five hundred lines', async () => {
            const fixture = await open(LogPage);
            expect(texts(page, '.message')).toEqual(['log.empty']);

            for (let id = 1; id <= 510; id++) {
                events.emit('log', {
                    id,
                    time: '2026-11-13T10:00:00.000Z',
                    source: 'app',
                    level: 'info',
                    message: `line ${id}`
                });
            }
            await settle(fixture);

            expect(page.querySelectorAll('.message').length).toBe(500);
            expect(texts(page, '.message')[0]).toBe('line 11');
        });
    });

    describe('login', () => {
        it('links to the Google login and shows no error by default', async () => {
            await open(LoginPage);

            expect(page.querySelector('a.btn')?.getAttribute('href')).toBe('/api/v1/auth/google');
            expect(page.querySelector('[role=alert]')).toBeNull();
        });

        it('explains a refused account, and treats any other error as a failed login', async () => {
            const fixture = await open(LoginPage, { error: 'not_allowed' });
            expect(texts(page, '[role=alert]')).toEqual(['login.error.not_allowed']);

            fixture.componentRef.setInput('error', '<script>');
            await settle(fixture);
            expect(texts(page, '[role=alert]')).toEqual(['login.error.failed']);
        });
    });

    describe('sounds', () => {
        it('says the settings are not available when the server refuses', async () => {
            api.getFeedbackSettings.mockReturnValue(throwError(() => new Error('403')));
            await open(SoundsPage);

            expect(texts(page, '.card p')).toContain('sound.unavailable');
        });
    });
});
