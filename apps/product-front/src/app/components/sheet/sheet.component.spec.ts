import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { SheetComponent } from './sheet.component';

@Component({
    standalone: true,
    imports: [SheetComponent],
    template: '<app-sheet (closed)="closings.set(closings() + 1)"><button type="button">Opslaan</button></app-sheet>'
})
class HostComponent {
    public readonly closings = signal(0);
}

describe('SheetComponent', () => {
    let host: HostComponent;
    let page: HTMLElement;

    beforeEach(async () => {
        HTMLDialogElement.prototype.showModal ??= vi.fn();
        const fixture = TestBed.createComponent(HostComponent);
        host = fixture.componentInstance;
        page = fixture.nativeElement as HTMLElement;
        fixture.detectChanges();
        await fixture.whenStable();
    });

    it('closes on a tap beside the sheet, but not on a tap inside it', () => {
        (page.querySelector('button') as HTMLElement).click();
        expect(host.closings()).toBe(0);

        (page.querySelector('dialog') as HTMLElement).click();
        expect(host.closings()).toBe(1);
    });

    it('closes on Escape instead of letting the browser close the dialog', () => {
        const cancel = new Event('cancel', { cancelable: true });
        (page.querySelector('dialog') as HTMLElement).dispatchEvent(cancel);

        expect(cancel.defaultPrevented).toBe(true);
        expect(host.closings()).toBe(1);
    });
});
