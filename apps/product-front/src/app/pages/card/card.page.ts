import {
    ChangeDetectionStrategy,
    Component,
    computed,
    inject,
    input,
    linkedSignal,
    numberAttribute,
    signal
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { finalize } from 'rxjs';

import { MembershipCard, cardTitle } from '@barcodescanner/shared';

import { CARD_SHOP_BRANDS } from '../../card-shops';
import { CardCodeComponent } from '../../components/card-code/card-code.component';
import { CardSheetComponent } from '../../components/card-sheet/card-sheet.component';
import { DisclosureComponent } from '../../components/disclosure/disclosure.component';
import { IconComponent } from '../../components/icon/icon.component';
import { MarkdownComponent } from '../../components/markdown/markdown.component';
import { MembershipCardStore } from '../../services/membership-card.store';

@Component({
    selector: 'app-card-page',
    standalone: true,
    imports: [
        RouterLink,
        TranslatePipe,
        CardCodeComponent,
        CardSheetComponent,
        DisclosureComponent,
        IconComponent,
        MarkdownComponent
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './card.page.html',
    styleUrl: './card.page.scss',
    host: { '[style.--brand]': 'brand()?.colour' }
})
export class CardPage {
    public readonly id = input.required({ transform: numberAttribute });

    protected readonly card = computed(() => this.store.cardById(this.id()));
    protected readonly brand = computed(() => {
        const card = this.card();

        return card ? CARD_SHOP_BRANDS[card.shop] : undefined;
    });

    protected readonly title = computed(() => {
        const card = this.card();

        return card ? cardTitle(card) : '';
    });

    protected readonly olderQr = linkedSignal({ source: this.id, computation: () => false });
    protected readonly editing = signal(false);
    protected readonly detailsOpen = signal(false);
    protected readonly busy = signal(false);

    private readonly store = inject(MembershipCardStore);
    private readonly router = inject(Router);

    protected toggleFavourite(card: MembershipCard): void {
        this.busy.set(true);
        this.store
            .setFavourite(card, !card.favourite)
            .pipe(finalize(() => this.busy.set(false)))
            .subscribe();
    }

    protected leave(): void {
        this.editing.set(false);
        void this.router.navigateByUrl('/cards');
    }
}
