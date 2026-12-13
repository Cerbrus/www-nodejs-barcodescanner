import { ComponentFixture, DeferBlockBehavior, DeferBlockState, TestBed } from '@angular/core/testing';
import { BarcodeFormat } from '@zxing/library';
import { of } from 'rxjs';

import { MembershipCard } from '@barcodescanner/shared';

import { click, type } from '../../../testing/fakes';
import { TranslateTesting } from '../../../testing/translate';
import { MembershipCardStore } from '../../services/membership-card.store';
import { CardSheetComponent } from './card-sheet.component';

interface Decoded {
    getText(): string;
    getBarcodeFormat(): BarcodeFormat;
}

const camera = vi.hoisted(() => ({ decoded: undefined as ((result?: Decoded) => void) | undefined }));

vi.mock('@zxing/browser', () => ({
    BrowserMultiFormatReader: class {
        public decodeFromConstraints(
            _: unknown,
            __: unknown,
            callback: (result?: Decoded) => void
        ): Promise<{ stop(): void }> {
            camera.decoded = callback;

            return Promise.resolve({ stop: vi.fn() });
        }
    }
}));

const bonus: MembershipCard = {
    id: 4,
    shop: 'ah',
    name: 'thuis',
    format: 'ean13',
    code: '2620000000008',
    details: '',
    favourite: false,
    createdAt: '2026-12-12T15:00:00.000Z'
};

describe('CardSheetComponent', () => {
    let fixture: ComponentFixture<CardSheetComponent>;
    let sheet: HTMLElement;
    const store = { save: vi.fn(), delete: vi.fn() };
    const events = { saved: vi.fn(), deleted: vi.fn(), closed: vi.fn() };

    const settle = async (): Promise<void> => {
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
    };
    const open = async (card?: MembershipCard): Promise<void> => {
        fixture = TestBed.createComponent(CardSheetComponent);
        fixture.componentRef.setInput('card', card);
        fixture.componentInstance.saved.subscribe(events.saved);
        fixture.componentInstance.deleted.subscribe(events.deleted);
        fixture.componentInstance.closed.subscribe(events.closed);
        sheet = fixture.nativeElement as HTMLElement;
        await settle();
    };
    const choose = async (shop: string): Promise<void> => {
        const select = sheet.querySelector('#card-shop') as HTMLSelectElement;
        select.value = shop;
        select.dispatchEvent(new Event('change'));
        await settle();
    };
    const drawnSquare = (): boolean | undefined =>
        sheet.querySelector('app-card-code svg')?.classList.contains('square');
    const saveButton = (): HTMLButtonElement =>
        sheet.querySelector('app-sheet-actions .btn.primary') as HTMLButtonElement;

    beforeEach(() => {
        vi.clearAllMocks();
        HTMLDialogElement.prototype.showModal ??= vi.fn();
        HTMLDialogElement.prototype.close ??= vi.fn();
        store.save.mockReturnValue(of({ ...bonus, id: 9 }));
        store.delete.mockReturnValue(of(undefined));
        camera.decoded = undefined;
        Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: vi.fn() } });
        TestBed.configureTestingModule({
            imports: [CardSheetComponent, TranslateTesting],
            deferBlockBehavior: DeferBlockBehavior.Manual,
            providers: [{ provide: MembershipCardStore, useValue: store }]
        });
    });

    it("picks the kind of code from what is typed and the shop's usual kind", async () => {
        await open();
        expect(saveButton().disabled).toBe(true);

        type(sheet, '#card-code', '0706 4087 1102 0');
        await settle();
        expect(saveButton().disabled).toBe(true);

        await choose('makro');
        expect(drawnSquare()).toBe(false);
        saveButton().click();
        expect(store.save).toHaveBeenLastCalledWith(undefined, expect.objectContaining({ format: 'code128' }));

        await choose('lidl');
        expect(drawnSquare()).toBe(true);

        type(sheet, '#card-code', 'AB-12');
        await settle();
        await choose('ah');
        expect(drawnSquare()).toBe(false);
        saveButton().click();
        expect(store.save).toHaveBeenLastCalledWith(undefined, expect.objectContaining({ format: 'code128' }));
    });

    it('saves only a card whose code fits, and one of another shop only with a name', async () => {
        await open();
        type(sheet, '#card-code', '2620000000001');
        await settle();

        expect(saveButton().disabled).toBe(true);
        expect(sheet.querySelector('app-card-code')).toBeNull();

        type(sheet, '#card-code', '2620 0000 00008');
        await settle();
        expect(sheet.querySelector('app-card-code svg')).not.toBeNull();
        await choose('other');
        expect(saveButton().disabled).toBe(true);

        type(sheet, '#card-name', 'Bibliotheek');
        await settle();
        saveButton().click();

        expect(store.save).toHaveBeenCalledWith(undefined, {
            shop: 'other',
            name: 'Bibliotheek',
            format: 'ean13',
            code: '2620 0000 00008',
            details: ''
        });
        expect(events.saved).toHaveBeenCalledWith({ ...bonus, id: 9 });
    });

    it('takes the code and its kind from the scanner and shows the code again', async () => {
        await open();
        click(sheet, 'button[aria-pressed]');
        await settle();
        const [block] = await fixture.getDeferBlocks();
        await block.render(DeferBlockState.Complete);
        await settle();

        expect(sheet.querySelector('app-card-scanner video')).not.toBeNull();

        camera.decoded?.({ getText: () => 'ACTION-9', getBarcodeFormat: () => BarcodeFormat.QR_CODE });
        await settle();

        expect((sheet.querySelector('#card-code') as HTMLInputElement).value).toBe('ACTION-9');
        expect(drawnSquare()).toBe(true);
        expect(sheet.querySelector('app-card-scanner')).toBeNull();
        expect(sheet.querySelector('app-card-code svg')).not.toBeNull();
    });

    it('opens an existing card with what it holds, changes it, and deletes it only after the question', async () => {
        await open(bonus);

        expect((sheet.querySelector('#card-name') as HTMLInputElement).value).toBe('thuis');
        expect((sheet.querySelector('#card-code') as HTMLInputElement).value).toBe('2620000000008');

        saveButton().click();
        expect(store.save).toHaveBeenCalledWith(4, {
            shop: 'ah',
            name: 'thuis',
            format: 'ean13',
            code: '2620000000008',
            details: ''
        });

        click(sheet, '.btn.danger');
        await settle();
        expect(store.delete).not.toHaveBeenCalled();

        click(sheet, 'app-confirm .btn.danger');
        expect(store.delete).toHaveBeenCalledWith(4);
        expect(events.deleted).toHaveBeenCalledTimes(1);
    });

    it('hides the scanner again from its button', async () => {
        await open();
        type(sheet, '#card-code', 'AB-12');
        await settle();

        click(sheet, 'button[aria-pressed]');
        await settle();
        expect(sheet.querySelector('app-card-code')).toBeNull();

        click(sheet, 'button[aria-pressed]');
        await settle();
        expect(sheet.querySelector('app-card-code svg')).not.toBeNull();
    });

    it('keeps the card when the delete question is answered with no, and closes on Escape', async () => {
        await open(bonus);
        click(sheet, '.btn.danger');
        await settle();
        click(sheet, 'app-confirm .btn:not(.danger)');
        await settle();

        expect(store.delete).not.toHaveBeenCalled();
        expect(sheet.querySelector('app-confirm')).toBeNull();
        expect(sheet.querySelector('app-sheet-actions')).not.toBeNull();

        sheet.querySelector('dialog')?.dispatchEvent(new Event('cancel'));
        expect(events.closed).toHaveBeenCalledTimes(1);
    });

    it('saves the details that are typed with the card, and opens a card with the ones it has', async () => {
        await open({ ...bonus, details: 'tot **2027**' });
        const field = sheet.querySelector('#card-details') as HTMLTextAreaElement;

        expect(field.value).toBe('tot **2027**');
        expect(field.getAttribute('maxlength')).toBe('500');

        type(sheet, '#card-details', 'Klantnummer 44812');
        await settle();
        saveButton().click();

        expect(store.save).toHaveBeenCalledWith(4, {
            shop: 'ah',
            name: 'thuis',
            format: 'ean13',
            code: '2620000000008',
            details: 'Klantnummer 44812'
        });
    });

    it('keeps what is typed when the cards are loaded again meanwhile, and starts over for another card', async () => {
        await open(bonus);
        type(sheet, '#card-name', 'werk');
        type(sheet, '#card-details', 'tot 2027');
        await settle();

        fixture.componentRef.setInput('card', { ...bonus });
        await settle();

        expect((sheet.querySelector('#card-name') as HTMLInputElement).value).toBe('werk');
        expect((sheet.querySelector('#card-details') as HTMLTextAreaElement).value).toBe('tot 2027');

        fixture.componentRef.setInput('card', { ...bonus, id: 5, name: 'ander' });
        await settle();

        expect((sheet.querySelector('#card-name') as HTMLInputElement).value).toBe('ander');
        expect((sheet.querySelector('#card-details') as HTMLTextAreaElement).value).toBe('');
    });

    it('has no delete button for a new card and closes from its close button', async () => {
        await open();

        expect(sheet.querySelector('.btn.danger')).toBeNull();

        click(sheet, 'app-sheet-actions .btn:not(.primary)');
        expect(events.closed).toHaveBeenCalledTimes(1);
    });
});
