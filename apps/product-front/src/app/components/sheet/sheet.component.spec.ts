import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { SheetComponent } from './sheet.component';

@Component({
    standalone: true,
    imports: [SheetComponent],
    template: `<app-sheet heading="Melk" (closed)="closings.set(closings() + 1)">
        <button type="button">Opslaan</button>
        <button sheetActions type="button">Bewerken</button>
    </app-sheet>`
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

    it('names the dialog by its heading, with the actions of the sheet beside the heading', () => {
        const heading = page.querySelector('.sheet-head h2.page-title') as HTMLElement;

        expect(heading.textContent?.trim()).toBe('Melk');
        expect(heading.id).toMatch(/^sheet-heading-\d+$/);
        expect(page.querySelector('dialog')?.getAttribute('aria-labelledby')).toBe(heading.id);
        expect(heading.nextElementSibling?.textContent).toBe('Bewerken');
        expect(page.querySelector('.sheet-head + button')?.textContent).toBe('Opslaan');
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
