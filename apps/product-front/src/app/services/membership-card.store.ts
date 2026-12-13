import { Injectable, inject, signal } from '@angular/core';
import { Observable, catchError, debounceTime, map, of, switchMap, tap } from 'rxjs';

import { MembershipCard, MembershipCardInput } from '@barcodescanner/shared';

import { ApiService } from './api.service';
import { EventsService } from './events.service';
import { updateSnapshot } from './snapshot';

const REFRESH_DELAY_MILLISECONDS = 150;

@Injectable({ providedIn: 'root' })
export class MembershipCardStore {
    public readonly cards = signal<Array<MembershipCard>>([]);

    private readonly api = inject(ApiService);

    constructor() {
        inject(EventsService)
            .on('membership_card')
            .pipe(
                debounceTime(REFRESH_DELAY_MILLISECONDS),
                switchMap(() => this.refresh())
            )
            .subscribe();
    }

    public cardById(id: number): MembershipCard | undefined {
        return this.cards().find((card) => card.id === id);
    }

    public load(): Observable<void> {
        return this.api.getMembershipCards().pipe(
            tap((cards) => this.cards.set(cards)),
            map(() => undefined)
        );
    }

    public restore(cards: Array<MembershipCard>): void {
        this.cards.set(cards);
    }

    public save(id: number | undefined, input: MembershipCardInput): Observable<MembershipCard> {
        const saved =
            id === undefined ? this.api.createMembershipCard(input) : this.api.updateMembershipCard(id, input);

        return saved.pipe(switchMap((card) => this.refresh().pipe(map(() => card))));
    }

    public setFavourite(
        { id, shop, name, format, code, details }: MembershipCard,
        favourite: boolean
    ): Observable<MembershipCard> {
        return this.save(id, { shop, name, format, code, details, favourite });
    }

    public delete(id: number): Observable<void> {
        return this.api.deleteMembershipCard(id).pipe(switchMap(() => this.refresh()));
    }

    private refresh(): Observable<void> {
        return this.load().pipe(
            tap(() => updateSnapshot({ membershipCards: this.cards() })),
            catchError(() => of(undefined))
        );
    }
}
