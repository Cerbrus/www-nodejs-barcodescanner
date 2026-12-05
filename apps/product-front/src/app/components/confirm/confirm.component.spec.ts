import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { click, texts } from '../../../testing/fakes';
import { TranslateTesting } from '../../../testing/translate';
import { ConfirmComponent } from './confirm.component';

@Component({
    standalone: true,
    imports: [ConfirmComponent],
    template: `<app-confirm
        question="Melk verwijderen?"
        confirmLabel="Verwijderen"
        [canConfirm]="canConfirm()"
        [busy]="busy()"
        [focusOnShow]="focusOnShow()"
        (confirmed)="answers.push('confirmed')"
        (cancelled)="answers.push('cancelled')"
    />`
})
class HostComponent {
    public readonly canConfirm = signal(true);
    public readonly busy = signal(false);
    public readonly focusOnShow = signal(true);
    public readonly answers: Array<string> = [];
}

describe('ConfirmComponent', () => {
    const render = async (change: (host: HostComponent) => void = () => undefined) => {
        TestBed.configureTestingModule({ imports: [HostComponent, TranslateTesting] });
        const fixture = TestBed.createComponent(HostComponent);
        change(fixture.componentInstance);
        document.body.appendChild(fixture.nativeElement);
        await fixture.whenStable();

        return { host: fixture.componentInstance, page: fixture.nativeElement as HTMLElement };
    };
    const labels = (page: HTMLElement): Array<string | null> =>
        Array.from(page.querySelectorAll('button'), (button) => button.getAttribute('aria-label'));

    afterEach(() => (document.body.innerHTML = ''));

    it('asks the question with cancel on the left and the red check on the right, which gets the focus', async () => {
        const { host, page } = await render();

        expect(texts(page, 'p')).toEqual(['Melk verwijderen?']);
        expect(labels(page)).toEqual(['common.cancel', 'Verwijderen']);
        expect(texts(page, 'button')).toEqual(['arrow_back', 'check']);
        expect(page.querySelector('button.danger')).toBe(document.activeElement);

        click(page, 'button');
        click(page, 'button.danger');
        expect(host.answers).toEqual(['cancelled', 'confirmed']);
    });

    it('leaves the focus where it is when told to, as on the design page with one per theme', async () => {
        const { page } = await render((host) => host.focusOnShow.set(false));

        expect(page.querySelector('button.danger')).not.toBe(document.activeElement);
    });

    it('offers only the way back when there is nothing to confirm, and blocks the check while busy', async () => {
        const blocked = await render((host) => host.canConfirm.set(false));
        expect(labels(blocked.page)).toEqual(['common.cancel']);
        document.body.innerHTML = '';
        TestBed.resetTestingModule();

        const busy = await render((host) => host.busy.set(true));
        expect((busy.page.querySelector('button.danger') as HTMLButtonElement).disabled).toBe(true);
    });
});
