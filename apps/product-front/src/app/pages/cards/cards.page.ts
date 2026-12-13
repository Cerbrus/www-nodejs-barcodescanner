import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

import { MembershipCard } from '@barcodescanner/shared';

import { CARD_SHOP_BRANDS, cardTitle } from '../../card-shops';
import { BackLinkComponent } from '../../components/back-link/back-link.component';
import { CardSheetComponent } from '../../components/card-sheet/card-sheet.component';
import { IconComponent } from '../../components/icon/icon.component';
import { MembershipCardStore } from '../../services/membership-card.store';

@Component({
    selector: 'app-cards-page',
    standalone: true,
    imports: [RouterLink, TranslatePipe, BackLinkComponent, CardSheetComponent, IconComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './cards.page.html',
    styleUrl: './cards.page.scss'
})
export class CardsPage {
    protected readonly store = inject(MembershipCardStore);
    protected readonly brands = CARD_SHOP_BRANDS;
    protected readonly titleOf = cardTitle;
    protected readonly adding = signal(false);
    protected readonly groups = computed(() =>
        [true, false]
            .map((favourite) => ({
                favourite,
                cards: this.store.cards().filter((card) => card.favourite === favourite)
            }))
            .filter((group) => group.cards.length)
    );

    private readonly router = inject(Router);

    protected open(card: MembershipCard): void {
        this.adding.set(false);
        void this.router.navigate(['/cards', card.id]);
    }
}
