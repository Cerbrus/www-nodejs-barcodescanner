import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { click, fakeStore, item } from '../../../testing/fakes';
import { TranslateTesting } from '../../../testing/translate';
import { ApiService } from '../../services/api.service';
import { ShoppingStore } from '../../services/shopping.store';
import { NewItemSheetComponent } from './new-item-sheet.component';

describe('NewItemSheetComponent', () => {
    let fixture: ComponentFixture<NewItemSheetComponent>;
    let page: HTMLElement;
    const answers: Array<string> = [];

    beforeEach(async () => {
        answers.length = 0;
        HTMLDialogElement.prototype.showModal ??= vi.fn();
        const store = fakeStore();
        store.createItem.mockImplementation((input: { name: string }) => of(item(9, input.name)));
        TestBed.configureTestingModule({
            imports: [NewItemSheetComponent, TranslateTesting],
            providers: [
                { provide: ShoppingStore, useValue: store },
                { provide: ApiService, useValue: { iconsUrl: '/icons', getIcons: () => of([]) } }
            ]
        });
        fixture = TestBed.createComponent(NewItemSheetComponent);
        fixture.componentRef.setInput('initialName', 'Halfvolle melk');
        fixture.componentRef.setInput('submitLabel', 'Maken en toevoegen');
        fixture.componentInstance.created.subscribe((made) => answers.push(`created ${made.name}`));
        fixture.componentInstance.cancelled.subscribe(() => answers.push('cancelled'));
        page = fixture.nativeElement as HTMLElement;
        await fixture.whenStable();
    });

    it('opens a sheet named after the new product, with the form filled in', () => {
        const heading = page.querySelector('h2') as HTMLElement;

        expect(heading.textContent?.trim()).toBe('naming.newItem');
        expect(page.querySelector('dialog')?.getAttribute('aria-labelledby')).toBe(heading.id);
        expect((page.querySelector('#new-item-name') as HTMLInputElement).value).toBe('Halfvolle melk');
        expect(page.querySelector('button.primary')?.getAttribute('aria-label')).toBe('Maken en toevoegen');
    });

    it('hands the made product on, and says so when the sheet is closed or the form cancelled', async () => {
        click(page, 'button.primary');
        await fixture.whenStable();
        click(page, 'button[aria-label="common.cancel"]');
        page.querySelector('dialog')?.dispatchEvent(new Event('cancel', { cancelable: true }));

        expect(answers).toEqual(['created Halfvolle melk', 'cancelled', 'cancelled']);
    });
});
