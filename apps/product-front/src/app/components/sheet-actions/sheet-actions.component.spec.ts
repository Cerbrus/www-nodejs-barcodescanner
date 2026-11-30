import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { click, texts } from '../../../testing/fakes';
import { TranslateTesting } from '../../../testing/translate';
import { SheetActionsComponent } from './sheet-actions.component';

@Component({
    standalone: true,
    imports: [SheetActionsComponent],
    template: `<app-sheet-actions
        submitIcon="add_link"
        submitLabel="2 barcodes"
        [showLabel]="showLabel()"
        [submitDisabled]="disabled()"
        [busy]="busy()"
        [focusSubmit]="focus()"
        (submitted)="answers.push('submitted')"
        (cancelled)="answers.push('cancelled')"
    />`
})
class HostComponent {
    public readonly showLabel = signal(false);
    public readonly disabled = signal(false);
    public readonly busy = signal(false);
    public readonly focus = signal(false);
    public readonly answers: Array<string> = [];
}

describe('SheetActionsComponent', () => {
    const render = async (change: (host: HostComponent) => void = () => undefined) => {
        TestBed.configureTestingModule({ imports: [HostComponent, TranslateTesting] });
        const fixture = TestBed.createComponent(HostComponent);
        change(fixture.componentInstance);
        document.body.appendChild(fixture.nativeElement);
        await fixture.whenStable();

        return { host: fixture.componentInstance, page: fixture.nativeElement as HTMLElement };
    };
    const buttons = (page: HTMLElement): Array<HTMLButtonElement> => Array.from(page.querySelectorAll('button'));

    afterEach(() => (document.body.innerHTML = ''));

    it('puts the action first and the close button of the popup on the right', async () => {
        const { host, page } = await render();

        expect(texts(page, 'button')).toEqual(['add_link', 'close']);
        expect(buttons(page).map((button) => button.getAttribute('aria-label'))).toEqual([
            '2 barcodes',
            'common.cancel'
        ]);
        expect(document.activeElement).not.toBe(buttons(page)[0]);

        click(page, 'button.primary');
        click(page, 'button:not(.primary)');
        expect(host.answers).toEqual(['submitted', 'cancelled']);
    });

    it('writes the label on the button when asked, and focuses it when asked', async () => {
        const { page } = await render((host) => {
            host.showLabel.set(true);
            host.focus.set(true);
        });

        expect(texts(page, 'button.primary')).toEqual(['add_link 2 barcodes']);
        expect(buttons(page)[0].getAttribute('aria-label')).toBeNull();
        expect(document.activeElement).toBe(buttons(page)[0]);
    });

    it('blocks both buttons while busy, and only the action when it cannot be done', async () => {
        const busy = await render((host) => host.busy.set(true));
        expect(buttons(busy.page).map((button) => button.disabled)).toEqual([false, true]);
        expect(buttons(busy.page)[0].getAttribute('aria-busy')).toBe('true');
        document.body.innerHTML = '';
        TestBed.resetTestingModule();

        const blocked = await render((host) => host.disabled.set(true));
        expect(buttons(blocked.page).map((button) => button.disabled)).toEqual([true, false]);
    });
});
