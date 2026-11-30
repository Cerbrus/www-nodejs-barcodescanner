import { ComponentFixture, TestBed } from '@angular/core/testing';

import { click, texts } from '../../../testing/fakes';
import { ToastService } from '../../services/toast.service';
import { ToastsComponent } from './toasts.component';

describe('ToastsComponent', () => {
    let fixture: ComponentFixture<ToastsComponent>;
    let page: HTMLElement;
    let toasts: ToastService;
    const settle = (): Promise<unknown> => fixture.whenStable();

    beforeEach(async () => {
        fixture = TestBed.createComponent(ToastsComponent);
        page = fixture.nativeElement as HTMLElement;
        toasts = TestBed.inject(ToastService);
        await fixture.whenStable();
    });

    it('is a polite live region above the page', () => {
        expect(page.getAttribute('popover')).toBe('manual');
        expect(page.getAttribute('aria-live')).toBe('polite');
        expect(page.querySelector('.toast')).toBeNull();
    });

    it('shows a message in its kind, with an action that runs and closes the message', async () => {
        const action = vi.fn();
        toasts.show({ kind: 'attention', text: 'Onbekende barcode', actionLabel: 'Benoemen', action });
        await settle();

        expect(texts(page, '.toast.attention')).toEqual(['Onbekende barcode Benoemen']);
        expect(page.querySelector('.toast-action')?.getAttribute('aria-label')).toBeNull();

        click(page, '.toast-action');
        await settle();

        expect(action).toHaveBeenCalledTimes(1);
        expect(page.querySelector('.toast')).toBeNull();
    });

    it('shows an action with an icon by its icon, named for a screen reader', async () => {
        toasts.show({
            kind: 'ok',
            text: 'Melk +1',
            actionLabel: 'Ongedaan maken',
            actionIcon: 'undo',
            action: vi.fn()
        });
        await settle();

        expect(texts(page, '.toast-action')).toEqual(['undo']);
        expect(page.querySelector('.toast-action')?.getAttribute('aria-label')).toBe('Ongedaan maken');
    });
});
