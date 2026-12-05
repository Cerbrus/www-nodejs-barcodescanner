import { ComponentFixture, TestBed } from '@angular/core/testing';

import { click, texts } from '../../../testing/fakes';
import { ToastComponent } from './toast.component';

describe('ToastComponent', () => {
    let fixture: ComponentFixture<ToastComponent>;
    let page: HTMLElement;
    const show = (inputs: Record<string, unknown>): void => {
        for (const [name, value] of Object.entries(inputs)) {
            fixture.componentRef.setInput(name, value);
        }
        fixture.detectChanges();
    };

    beforeEach(() => {
        TestBed.configureTestingModule({ imports: [ToastComponent] });
        fixture = TestBed.createComponent(ToastComponent);
        page = fixture.nativeElement as HTMLElement;
    });

    it('shows its text in the colour of its kind, without a button when it has no action', () => {
        show({ text: 'Opgeslagen' });
        expect(page.classList).toContain('toast');
        expect(page.classList).toContain('ok');
        expect(page.querySelector('.toast-action')).toBeNull();

        show({ kind: 'error' });
        expect(page.classList).toContain('error');
    });

    it('shows its action as a word, or as an icon named by its label, and reports a tap', () => {
        let taps = 0;
        fixture.componentInstance.acted.subscribe(() => taps++);
        show({ text: 'Onbekende barcode', actionLabel: 'Benoemen' });
        expect(texts(page, '.toast-action')).toEqual(['Benoemen']);
        expect(page.querySelector('.toast-action')?.getAttribute('aria-label')).toBeNull();

        show({ actionIcon: 'undo' });
        expect(texts(page, '.toast-action')).toEqual(['undo']);
        expect(page.querySelector('.toast-action')?.getAttribute('aria-label')).toBe('Benoemen');

        click(page, '.toast-action');
        expect(taps).toBe(1);
    });
});
