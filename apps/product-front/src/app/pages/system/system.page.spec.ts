import { computed, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { of, throwError } from 'rxjs';

import { AgentStatus, AuthState } from '@barcodescanner/shared';

import { FakeEvents, FakeRemarks, click, fakeEvents, fakeRemarks, texts } from '../../../testing/fakes';
import { TranslateTesting } from '../../../testing/translate';
import { ApiService } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';
import { EventsService } from '../../services/events.service';
import { PushService, PushStatus } from '../../services/push.service';
import { RemarkService } from '../../services/remark.service';
import { ToastService } from '../../services/toast.service';
import { SystemPage } from './system.page';

const OWNER: AuthState = { enabled: true, authenticated: true, owner: true, email: 'owner@example.com' };
const GUEST: AuthState = { enabled: true, authenticated: true, owner: false, email: 'guest@example.com' };
const LOGIN_OFF: AuthState = { enabled: false, authenticated: true, owner: true };

describe('SystemPage', () => {
    let fixture: ComponentFixture<SystemPage>;
    let page: HTMLElement;
    let events: FakeEvents;
    let remarks: FakeRemarks;
    const state = signal<AuthState | undefined>(OWNER);
    const auth = { state, owner: computed(() => state()?.owner ?? false), logout: vi.fn(() => of(undefined)) };
    const push = {
        status: signal<PushStatus>('off'),
        busy: signal(false),
        enable: vi.fn(() => Promise.resolve()),
        disable: vi.fn(() => Promise.resolve())
    };
    const api = { getAgentStatus: vi.fn(), getHealth: vi.fn(), sendTestPush: vi.fn() };

    const open = async (who: AuthState): Promise<void> => {
        state.set(who);
        fixture = TestBed.createComponent(SystemPage);
        page = fixture.nativeElement as HTMLElement;
        await settle();
    };
    const settle = async (): Promise<void> => {
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
    };
    const groups = (): Array<string> => texts(page, '.section-title');
    const row = (label: string): HTMLElement =>
        Array.from(page.querySelectorAll('.row')).find((candidate) =>
            (candidate.querySelector('.label')?.textContent ?? '').includes(label)
        ) as HTMLElement;
    const scanner = (status: Partial<AgentStatus>): void => {
        api.getAgentStatus.mockReturnValue(of(status));
    };

    beforeEach(() => {
        vi.clearAllMocks();
        localStorage.clear();
        delete document.documentElement.dataset['theme'];
        delete document.documentElement.dataset['skin'];
        events = fakeEvents();
        remarks = fakeRemarks();
        push.status.set('off');
        push.busy.set(false);
        api.getHealth.mockReturnValue(
            of({ status: 'ok', version: '1.1.32', commit: 'c96a5b5d1a16', builtAt: '2026-11-13T21:29:08Z' })
        );
        api.sendTestPush.mockReturnValue(of({ sent: 1, failed: 0 }));
        scanner({ agentOnline: true, scanner: 'connected', lastHandheldScanAt: '2026-11-13T20:41:00Z' });
        TestBed.configureTestingModule({
            imports: [SystemPage, TranslateTesting],
            providers: [
                provideRouter([]),
                { provide: AuthService, useValue: auth },
                { provide: PushService, useValue: push },
                { provide: ApiService, useValue: api },
                { provide: EventsService, useValue: events },
                { provide: RemarkService, useValue: remarks }
            ]
        });
    });

    afterEach(() => vi.unstubAllGlobals());

    it('shows the owner three groups, with the management rows in order and the version below', async () => {
        await open(OWNER);

        expect(groups()).toEqual(['system.device', 'login.account', 'system.management']);
        expect(
            Array.from(page.querySelectorAll('.row.link'), (link) =>
                (link.querySelector('a') ?? link).getAttribute('href')
            )
        ).toEqual(['/remarks', '/cards', '/changelog', '/catalog', '/sounds', '/history', '/log', '/design']);
        expect(texts(page, '.version')[0]).toContain('1.1.32 (c96a5b5)');
    });

    it('clips the row highlight to the rounded corners of its group', async () => {
        await open(OWNER);

        const groups = Array.from(page.querySelectorAll<HTMLElement>('.card.group'));

        expect(groups.length).toBeGreaterThan(0);
        expect(groups.every((group) => getComputedStyle(group).overflow === 'hidden')).toBe(true);
    });

    it('shows another account only this device and the account, and asks the server for nothing of the owner', async () => {
        await open(GUEST);

        expect(groups()).toEqual(['system.device', 'login.account']);
        expect(page.querySelector('.version')).toBeNull();
        expect(
            Array.from(page.querySelectorAll('.row.link'), (link) =>
                (link.querySelector('a') ?? link).getAttribute('href')
            )
        ).toEqual(['/remarks', '/cards', '/changelog']);
        expect(api.getAgentStatus).not.toHaveBeenCalled();
        expect(texts(page, '.row .truncate')).toEqual(['guest@example.com']);
    });

    it('leaves the account group out when login is switched off', async () => {
        await open(LOGIN_OFF);

        expect(groups()).toEqual(['system.device', 'system.management']);
    });

    it('switches language and remembers it on this device', async () => {
        await open(GUEST);
        const use = vi.spyOn(TestBed.inject(TranslateService), 'use');

        click(row('system.language'), '.segment', 1);
        await settle();

        expect(use).toHaveBeenCalledWith('en');
        expect(localStorage.getItem('language')).toBe('en');
        expect(row('system.language').querySelector('.segment.chosen')?.getAttribute('aria-label')).toBe('language.en');
    });

    it('switches appearance, applies it to the page and remembers it', async () => {
        await open(GUEST);
        const chosen = (): string | null | undefined =>
            row('system.skin').querySelector('.segment.chosen')?.getAttribute('aria-label');

        click(row('system.skin'), '.segment', 2);
        await settle();

        expect(document.documentElement.dataset['theme']).toBe('dark');
        expect(localStorage.getItem('theme')).toBe('dark');
        expect(chosen()).toBe('theme.dark');

        click(row('system.skin'), '.segment', 0);
        await settle();

        expect(document.documentElement.dataset['theme']).toBeUndefined();
        expect(chosen()).toBe('theme.auto');
    });

    it('offers the theme and the appearance on one row, with a name on the chosen appearance only', async () => {
        localStorage.setItem('skin', 'nord');
        await open(GUEST);
        const look = row('system.skin');
        const list = look.querySelector('app-skin-select select') as HTMLSelectElement;

        expect(list.value).toBe('nord');
        expect(texts(look, '.segment')).toEqual(['brightness_auto theme.autoShort', 'light_mode', 'dark_mode']);

        list.value = 'comic';
        list.dispatchEvent(new Event('change'));
        await settle();

        expect(document.documentElement.dataset['skin']).toBe('comic');
        expect(page.querySelectorAll('.row.choice').length).toBe(2);
    });

    it('shows the theme of the season while the seasonal switch is on, and the chosen theme again when it is off', async () => {
        vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 10, 25, 12) });
        localStorage.setItem('skin', 'nord');
        await open(GUEST);
        const seasonal = row('system.skin').querySelector('button.season') as HTMLButtonElement;

        expect(document.documentElement.dataset['skin']).toBe('nord');
        expect([seasonal.getAttribute('aria-label'), seasonal.getAttribute('aria-pressed'), seasonal.title]).toEqual([
            'system.seasonal',
            'false',
            'system.seasonal'
        ]);

        seasonal.click();
        await settle();

        expect(document.documentElement.dataset['skin']).toBe('sinterklaas');
        expect([seasonal.classList.contains('primary'), seasonal.getAttribute('aria-pressed'), seasonal.title]).toEqual(
            [true, 'true', 'skin.sinterklaas']
        );
        expect((row('system.skin').querySelector('select') as HTMLSelectElement).value).toBe('nord');
        expect(localStorage.getItem('seasonal')).toBe('on');

        seasonal.click();
        await settle();

        expect(document.documentElement.dataset['skin']).toBe('nord');
        expect(localStorage.getItem('seasonal')).toBe('off');
        vi.useRealTimers();
    });

    it('offers to turn notifications on, and says so when that fails', async () => {
        await open(GUEST);
        expect(texts(row('push.title'), '.hint')).toEqual(['push.state.off']);
        expect(texts(page, '.note')).toEqual([]);

        push.enable.mockReturnValueOnce(Promise.reject(new Error('refused')));
        click(row('push.title'), 'button.primary');
        await settle();

        expect(push.enable).toHaveBeenCalledTimes(1);
        expect(
            TestBed.inject(ToastService)
                .toasts()
                .map((toast) => toast.text)
        ).toEqual(['push.failed']);
    });

    it('explains why when notifications are blocked or not supported, without a button', async () => {
        push.status.set('denied');
        await open(GUEST);

        expect(texts(page, '.note')).toEqual(['push.denied']);
        expect(row('push.title').querySelector('button')).toBeNull();

        push.status.set('unsupported');
        await settle();

        expect(texts(page, '.note')).toEqual(['push.unsupported']);
    });

    it('lets everyone turn notifications off, and only the owner send a test notification', async () => {
        push.status.set('on');
        await open(GUEST);
        expect(
            Array.from(row('push.title').querySelectorAll('button')).map((button) => button.getAttribute('aria-label'))
        ).toEqual(['push.disable']);
        expect(texts(page, '.note')).toEqual([]);

        click(row('push.title'), 'button');
        expect(push.disable).toHaveBeenCalledTimes(1);

        await open(OWNER);
        click(row('push.title'), 'button', 0);

        expect(api.sendTestPush).toHaveBeenCalledTimes(1);
        expect(TestBed.inject(ToastService).toasts().at(-1)?.text).toBe('push.testResult');
    });

    it('lets every account write a remark, point at a part, and open its remarks', async () => {
        await open(GUEST);
        expect(
            Array.from(row('remark.mine').querySelectorAll('button')).map((button) => button.getAttribute('aria-label'))
        ).toEqual(['remark.point', 'remark.write']);
        expect(texts(page, '.row.link .label')).toEqual(['remark.mine', 'cards.title', 'changelog.title']);

        click(row('remark.mine'), 'button', 1);
        expect(remarks.draft()).toEqual({ target: undefined });

        click(row('remark.mine'), 'button', 0);
        expect(remarks.pointing()).toBe(true);
        expect(remarks.draft()).toBeUndefined();
    });

    it('shows how many open remarks there are on the Feedback row, and nothing when there are none', async () => {
        await open(OWNER);
        expect(page.querySelector('.row.link .count-badge')).toBeNull();

        remarks.ready.set(3);
        await settle();

        expect(texts(page, '.row.link .count-badge')).toEqual(['3']);
    });

    it('shows how many remarks wait for a connection, and names the list "Feedback" for the owner', async () => {
        remarks.waiting.set(2);
        await open(OWNER);

        expect(texts(row('remark.listTitle'), '.hint')).toEqual(['remark.waiting']);
        expect(texts(page, '.row.link .label')[0]).toContain('remark.listTitle');
    });

    it('logs out only after a confirmation', async () => {
        await open(GUEST);
        click(page, 'button.danger');
        await settle();
        expect(auth.logout).not.toHaveBeenCalled();
        expect(texts(page, '.note p')).toEqual(['login.logoutConfirm']);

        (
            Array.from(page.querySelectorAll('button')).find((button) =>
                `${button.textContent} ${button.getAttribute('aria-label')}`.includes('common.cancel')
            ) as HTMLElement
        ).click();
        await settle();
        expect(page.querySelector('app-confirm')).toBeNull();

        click(page, 'button.danger');
        await settle();
        click(page, 'button.danger');

        expect(auth.logout).toHaveBeenCalledTimes(1);
    });

    it('shows the live connection and the scanner with a green dot, and the last scan', async () => {
        await open(OWNER);

        expect(texts(row('system.connection'), '.value')).toEqual(['log.live']);
        expect(row('system.connection').querySelector('.dot.bad')).toBeNull();
        expect(texts(row('system.scanner'), '.value')).toEqual(['system.scannerState.connected']);
        expect(row('system.scanner').querySelector('.dot.bad')).toBeNull();
        expect(texts(row('system.scanner'), '.hint')[0]).toContain('system.lastHandheldScan');
    });

    it('puts the scanner state on the title line, above the last scan', async () => {
        await open(OWNER);

        const head = row('system.scanner').querySelector('.head') as HTMLElement;
        expect(head.textContent).toContain('system.scanner');
        expect(texts(head, '.value')).toEqual(['system.scannerState.connected']);
        expect(head.querySelector('.hint')).toBeNull();
    });

    it('turns the dots red when the connection is down or the scanner is away', async () => {
        scanner({ agentOnline: true });
        await open(OWNER);
        events.connected.set(false);
        await settle();

        expect(row('system.connection').querySelector('.dot.bad')).not.toBeNull();
        expect(texts(row('system.scanner'), '.value')).toEqual(['system.scannerState.waiting']);
        expect(row('system.scanner').querySelector('.dot.bad')).not.toBeNull();
    });

    it('says the scanner service is not reachable when it is down or cannot be asked', async () => {
        scanner({ agentOnline: false, scanner: 'connected' });
        await open(OWNER);
        expect(texts(row('system.scanner'), '.value')).toEqual(['system.scannerState.offline']);

        api.getAgentStatus.mockReturnValue(throwError(() => new Error('403')));
        events.emit('agent', {});
        await settle();

        expect(texts(row('system.scanner'), '.value')).toEqual(['system.scannerState.offline']);
    });

    it('asks for the scanner status again after a scan', async () => {
        await open(OWNER);
        events.emit('scan', {});

        expect(api.getAgentStatus).toHaveBeenCalledTimes(2);
    });

    it('shows a version without commit, and dots while the server has not answered', async () => {
        api.getHealth.mockReturnValue(of({ status: 'ok', version: 'dev' }));
        await open(OWNER);
        expect(texts(page, '.version .font-mono')).toEqual(['dev']);

        api.getHealth.mockReturnValue(throwError(() => new Error('down')));
        await open(OWNER);
        expect(texts(page, '.version .font-mono')).toEqual(['…']);
    });
});
