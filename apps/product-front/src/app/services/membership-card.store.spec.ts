import { TestBed } from '@angular/core/testing';
import { Observable, Subject, filter, of, throwError } from 'rxjs';

import { MembershipCard, MembershipCardInput } from '@barcodescanner/shared';

import { ApiService } from './api.service';
import { EventsService } from './events.service';
import { MembershipCardStore } from './membership-card.store';
import { Snapshot, loadSnapshot, saveSnapshot } from './snapshot';

const input: MembershipCardInput = { shop: 'ah', name: '', format: 'ean13', code: '2620000000008', details: '' };
const bonus: MembershipCard = { ...input, id: 4, favourite: false, createdAt: '2026-12-12T15:00:00.000Z' };
const snapshot: Snapshot = { savedAt: '2026-12-12T08:00:00.000Z', sections: [], items: [], entries: [], inbox: [] };

describe('MembershipCardStore', () => {
    let events$: Subject<string>;
    let store: MembershipCardStore;
    const api = {
        getMembershipCards: vi.fn(),
        createMembershipCard: vi.fn(),
        updateMembershipCard: vi.fn(),
        deleteMembershipCard: vi.fn()
    };

    beforeEach(() => {
        vi.useFakeTimers();
        vi.clearAllMocks();
        localStorage.clear();
        events$ = new Subject<string>();
        api.getMembershipCards.mockReturnValue(of([bonus]));
        TestBed.configureTestingModule({
            providers: [
                { provide: ApiService, useValue: api },
                {
                    provide: EventsService,
                    useValue: {
                        on: (...types: Array<string>): Observable<string> =>
                            events$.pipe(filter((type) => types.includes(type)))
                    }
                }
            ]
        });
        store = TestBed.inject(MembershipCardStore);
    });

    afterEach(() => vi.useRealTimers());

    it('loads the cards, finds one by its id, and takes them back from a snapshot', () => {
        store.load().subscribe();

        expect(store.cards()).toEqual([bonus]);
        expect(store.cardById(4)?.code).toBe('2620000000008');
        expect(store.cardById(5)).toBeUndefined();

        store.restore([]);
        expect(store.cards()).toEqual([]);
    });

    it('reloads shortly after a card event and writes the cards into the snapshot that is there', () => {
        saveSnapshot(snapshot);

        events$.next('membership_card');
        events$.next('membership_card');
        vi.advanceTimersByTime(200);

        expect(api.getMembershipCards).toHaveBeenCalledTimes(1);
        expect(loadSnapshot()).toEqual({ ...snapshot, membershipCards: [bonus] });
    });

    it('makes a new card or changes an existing one, and deletes one, reloading after each', () => {
        api.createMembershipCard.mockReturnValue(of({ ...bonus, id: 5 }));
        api.updateMembershipCard.mockReturnValue(of(bonus));
        api.deleteMembershipCard.mockReturnValue(of(undefined));
        const saved: Array<number> = [];

        store.save(undefined, input).subscribe((card) => saved.push(card.id));
        store.save(4, input).subscribe((card) => saved.push(card.id));
        store.delete(4).subscribe();

        expect(saved).toEqual([5, 4]);
        expect(api.createMembershipCard).toHaveBeenCalledWith(input);
        expect(api.updateMembershipCard).toHaveBeenCalledWith(4, input);
        expect(api.deleteMembershipCard).toHaveBeenCalledWith(4);
        expect(api.getMembershipCards).toHaveBeenCalledTimes(3);
    });

    it('marks a card as a favourite or not by sending what the card holds, and reloads after it', () => {
        api.updateMembershipCard.mockReturnValue(of({ ...bonus, favourite: true }));
        const saved: Array<boolean> = [];

        store.setFavourite({ ...bonus, details: 'tot 2027' }, true).subscribe((card) => saved.push(card.favourite));

        expect(saved).toEqual([true]);
        expect(api.updateMembershipCard).toHaveBeenCalledWith(4, { ...input, details: 'tot 2027', favourite: true });
        expect(api.getMembershipCards).toHaveBeenCalledTimes(1);
    });

    it('finishes a change and leaves the cards as they were when the reload after it fails', () => {
        store.restore([bonus]);
        api.deleteMembershipCard.mockReturnValue(of(undefined));
        api.getMembershipCards.mockReturnValue(throwError(() => new Error('away')));
        const done = vi.fn();

        store.delete(4).subscribe(done);

        expect(done).toHaveBeenCalledTimes(1);
        expect(store.cards()).toEqual([bonus]);
    });
});
