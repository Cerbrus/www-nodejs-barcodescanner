import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { MembershipCard } from '@barcodescanner/shared';

import { click, texts } from '../../../testing/fakes';
import { TranslateTesting } from '../../../testing/translate';
import { MembershipCardStore } from '../../services/membership-card.store';
import { CardsPage } from './cards.page';

const card = (id: number, change: Partial<MembershipCard> = {}): MembershipCard => ({
    id,
    shop: 'ah',
    name: '',
    format: 'ean13',
    code: '2620000000008',
    details: '',
    favourite: false,
    createdAt: '2026-12-12T15:00:00.000Z',
    ...change
});

describe('CardsPage', () => {
    let fixture: ComponentFixture<CardsPage>;
    let page: HTMLElement;
    const cards = signal<Array<MembershipCard>>([]);

    beforeEach(() => {
        HTMLDialogElement.prototype.showModal ??= vi.fn();
        HTMLDialogElement.prototype.close ??= vi.fn();
        cards.set([]);
        TestBed.configureTestingModule({
            imports: [CardsPage, TranslateTesting],
            providers: [provideRouter([]), { provide: MembershipCardStore, useValue: { cards, save: vi.fn() } }]
        });
        fixture = TestBed.createComponent(CardsPage);
        page = fixture.nativeElement as HTMLElement;
        fixture.detectChanges();
    });

    it('says so when there are no cards', () => {
        expect(texts(page, '.empty')).toEqual(['cards.empty']);
    });

    it('holds the filter that outlines each logo as a sticker, hidden from screen readers', () => {
        const filters = page.querySelector('svg.filters');

        expect(filters?.getAttribute('aria-hidden')).toBe('true');
        expect(filters?.querySelector('filter#card-sticker feMorphology')?.getAttribute('operator')).toBe('dilate');
    });

    it('shows each card in the colour and with the logo of its shop, linked to its own page', () => {
        cards.set([
            card(1),
            card(2, { shop: 'lidl', name: 'Plus', format: 'qr', code: 'x' }),
            card(3, { shop: 'other', name: 'Bibliotheek' })
        ]);
        fixture.detectChanges();
        const tiles = Array.from(page.querySelectorAll<HTMLAnchorElement>('.shop-card'));

        expect(texts(page, '.shop-card .name')).toEqual(['Albert Heijn', 'Lidl · Plus', 'Bibliotheek']);
        expect(tiles.map((tile) => tile.getAttribute('href'))).toEqual(['/cards/1', '/cards/2', '/cards/3']);
        expect(tiles.map((tile) => tile.style.getPropertyValue('--brand'))).toEqual(['#00ade6', '#0050aa', '']);
        expect(tiles.map((tile) => tile.querySelector('img')?.getAttribute('src'))).toEqual([
            'assets/shops/ah.svg',
            'assets/shops/lidl.svg',
            undefined
        ]);
        expect(tiles[2].querySelector('app-icon')?.textContent).toBe('card_membership');
    });

    it('shows the favourites first in a group of their own, each with a star, and the others below them', () => {
        cards.set([
            card(1, { favourite: true }),
            card(2, { shop: 'lidl', favourite: true }),
            card(3, { shop: 'hema' })
        ]);
        fixture.detectChanges();

        expect(texts(page, '.cards.favourites .shop-card .name')).toEqual(['Albert Heijn', 'Lidl']);
        expect(texts(page, '.cards:not(.favourites) .shop-card .name')).toEqual(['HEMA']);
        expect(page.querySelectorAll('.cards.favourites .star')).toHaveLength(2);
        expect(page.querySelector('.cards:not(.favourites) .star')).toBeNull();
        expect(page.querySelector('.empty')).toBeNull();
    });

    it('has no group of favourites without one, and no empty message when every card is a favourite', () => {
        cards.set([card(1)]);
        fixture.detectChanges();
        expect(page.querySelector('.cards.favourites')).toBeNull();

        cards.set([card(1, { favourite: true })]);
        fixture.detectChanges();
        expect(page.querySelector('.empty')).toBeNull();
    });

    it('opens the sheet for a new card, and goes to the card once it is saved', async () => {
        const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

        click(page, '.btn.primary');
        fixture.detectChanges();
        await fixture.whenStable();
        const sheet = fixture.debugElement.query((element) => element.name === 'app-card-sheet');

        expect(sheet).not.toBeNull();

        sheet.triggerEventHandler('saved', card(7));
        fixture.detectChanges();

        expect(navigate).toHaveBeenCalledWith(['/cards', 7]);
        expect(page.querySelector('app-card-sheet')).toBeNull();
    });

    it('closes the sheet without a card when it is closed', async () => {
        click(page, '.btn.primary');
        fixture.detectChanges();
        await fixture.whenStable();

        fixture.debugElement.query((element) => element.name === 'app-card-sheet').triggerEventHandler('closed');
        fixture.detectChanges();

        expect(page.querySelector('app-card-sheet')).toBeNull();
    });
});
