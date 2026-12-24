import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Subject } from 'rxjs';

import { MembershipCard } from '@barcodescanner/shared';

import { click, texts } from '../../../testing/fakes';
import { TranslateTesting } from '../../../testing/translate';
import { MembershipCardStore } from '../../services/membership-card.store';
import { CardPage } from './card.page';

const bonus: MembershipCard = {
    id: 4,
    shop: 'ah',
    name: '',
    format: 'ean13',
    code: '2620000000008',
    details: '',
    favourite: false,
    createdAt: '2026-12-12T15:00:00.000Z'
};

describe('CardPage', () => {
    let fixture: ComponentFixture<CardPage>;
    let page: HTMLElement;
    const cards = signal<Array<MembershipCard>>([]);
    const setFavourite = vi.fn();

    const open = (id: number): void => {
        fixture = TestBed.createComponent(CardPage);
        fixture.componentRef.setInput('id', String(id));
        page = fixture.nativeElement as HTMLElement;
        fixture.detectChanges();
    };

    beforeEach(() => {
        HTMLDialogElement.prototype.showModal ??= vi.fn();
        HTMLDialogElement.prototype.close ??= vi.fn();
        cards.set([bonus, { ...bonus, id: 5, shop: 'other', name: 'Bibliotheek', format: 'qr', code: 'LID-123' }]);
        setFavourite.mockReset();
        TestBed.configureTestingModule({
            imports: [CardPage, TranslateTesting],
            providers: [
                provideRouter([]),
                {
                    provide: MembershipCardStore,
                    useValue: { cards, setFavourite, cardById: (id: number) => cards().find((card) => card.id === id) }
                }
            ]
        });
    });

    it('shows a card in the colour of its shop, with the logo, the code drawn large and the number below it', () => {
        open(4);

        expect(page.style.getPropertyValue('--brand')).toBe('#00ade6');
        expect(page.querySelector('.logo')?.getAttribute('alt')).toBe('Albert Heijn');
        expect(page.querySelector('.title')?.classList.contains('sr-only')).toBe(true);
        expect(page.querySelector('app-card-code svg')?.getAttribute('aria-label')).toBe('Albert Heijn');
        expect(texts(page, '.number')).toEqual(['2620000000008']);
    });

    it('shows a card of another shop under its own name, as a QR code, without a shop colour', () => {
        open(5);

        expect(page.style.getPropertyValue('--brand')).toBe('');
        expect(page.querySelector('.logo')).toBeNull();
        expect(texts(page, '.title')).toEqual(['Bibliotheek']);
        expect(page.querySelector('app-card-code svg')?.classList.contains('square')).toBe(true);
    });

    it('switches a QR code to the older drawing and back, and starts with the new one on every card', () => {
        const drawing = (): string | null | undefined => page.querySelector('app-card-code path')?.getAttribute('d');
        const toggle = (): HTMLButtonElement => page.querySelector('button.older-qr') as HTMLButtonElement;
        cards.update((all) => [...all, { ...all[1], id: 6 }]);
        open(5);
        const packed = drawing();

        expect(toggle().getAttribute('aria-pressed')).toBe('false');
        toggle().click();
        fixture.detectChanges();
        expect(toggle().getAttribute('aria-pressed')).toBe('true');
        expect(drawing()).not.toBe(packed);

        toggle().click();
        fixture.detectChanges();
        expect(drawing()).toBe(packed);

        toggle().click();
        fixture.componentRef.setInput('id', '6');
        fixture.detectChanges();
        expect(toggle().getAttribute('aria-pressed')).toBe('false');
        expect(drawing()).toBe(packed);
    });

    it('has no switch on a barcode', () => {
        open(4);

        expect(page.querySelector('button.older-qr')).toBeNull();
    });

    it('marks the card as a favourite from the star, which is pressed and filled for a favourite', () => {
        const answer = new Subject<MembershipCard>();
        setFavourite.mockReturnValue(answer);
        open(4);
        const star = page.querySelector('button.favourite') as HTMLButtonElement;

        expect(star.getAttribute('aria-pressed')).toBe('false');
        expect(star.querySelector('app-icon')?.classList.contains('filled')).toBe(false);

        star.click();
        fixture.detectChanges();
        expect(setFavourite).toHaveBeenCalledWith(bonus, true);
        expect(star.disabled).toBe(true);

        cards.update((all) => all.map((card) => (card.id === 4 ? { ...card, favourite: true } : card)));
        answer.next({ ...bonus, favourite: true });
        answer.complete();
        fixture.detectChanges();

        expect(star.disabled).toBe(false);
        expect(star.classList.contains('on')).toBe(true);
        expect(star.getAttribute('aria-pressed')).toBe('true');
        expect(star.querySelector('app-icon')?.classList.contains('filled')).toBe(true);
    });

    it('opens the sheet from the pencil, closes it after saving, and leaves for the cards after a delete', async () => {
        const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
        open(4);

        click(page, 'button.btn:not(.favourite)');
        fixture.detectChanges();
        await fixture.whenStable();
        const sheet = fixture.debugElement.query((element) => element.name === 'app-card-sheet');

        sheet.triggerEventHandler('saved', bonus);
        fixture.detectChanges();
        expect(page.querySelector('app-card-sheet')).toBeNull();

        click(page, 'button.btn:not(.favourite)');
        fixture.detectChanges();
        fixture.debugElement.query((element) => element.name === 'app-card-sheet').triggerEventHandler('closed');
        fixture.detectChanges();
        expect(page.querySelector('app-card-sheet')).toBeNull();

        click(page, 'button.btn:not(.favourite)');
        fixture.detectChanges();
        fixture.debugElement.query((element) => element.name === 'app-card-sheet').triggerEventHandler('deleted');

        expect(navigate).toHaveBeenCalledWith('/cards');
    });

    it('keeps the details of a card behind a fold, shown as markdown once it is opened', () => {
        open(4);
        expect(page.querySelector('.details')).toBeNull();

        cards.set([{ ...bonus, details: 'Geldig tot **2027**' }]);
        fixture.detectChanges();
        const fold = page.querySelector('.details .disclosure') as HTMLButtonElement;

        expect(fold.textContent).toContain('cards.details');
        expect(fold.getAttribute('aria-expanded')).toBe('false');
        expect(page.querySelector('app-markdown')).toBeNull();

        fold.click();
        fixture.detectChanges();

        expect(fold.getAttribute('aria-expanded')).toBe('true');
        expect(page.querySelector('app-markdown strong')?.textContent).toBe('2027');

        fold.click();
        fixture.detectChanges();
        expect(page.querySelector('app-markdown')).toBeNull();
    });

    it('says the card is gone when there is none with that number, and still leads back', () => {
        open(99);

        expect(texts(page, '.panel')).toEqual(['cards.gone']);
        expect(page.querySelector('a.btn')?.getAttribute('href')).toBe('/cards');
        expect(page.querySelector('button.btn')).toBeNull();
    });
});
