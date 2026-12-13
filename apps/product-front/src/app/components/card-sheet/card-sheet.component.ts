import {
    ChangeDetectionStrategy,
    Component,
    WritableSignal,
    computed,
    inject,
    input,
    linkedSignal,
    output,
    signal,
    untracked
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { finalize } from 'rxjs';

import {
    CardFormat,
    CardShop,
    MAX_CARD_CODE_LENGTH,
    MAX_CARD_DETAILS_LENGTH,
    MAX_CARD_NAME_LENGTH,
    MembershipCard,
    MembershipCardInput,
    cardProblem,
    cleanCardCode
} from '@barcodescanner/shared';

import { cardFormatOf } from '../../card-format';
import { CARD_SHOPS_BY_GROUP, CARD_SHOP_BRANDS } from '../../card-shops';
import { MembershipCardStore } from '../../services/membership-card.store';
import { CardCodeComponent } from '../card-code/card-code.component';
import { CardScannerComponent, ReadCard } from '../card-scanner/card-scanner.component';
import { ConfirmComponent } from '../confirm/confirm.component';
import { IconComponent } from '../icon/icon.component';
import { SheetComponent } from '../sheet/sheet.component';
import { SheetActionsComponent } from '../sheet-actions/sheet-actions.component';

@Component({
    selector: 'app-card-sheet',
    standalone: true,
    imports: [
        FormsModule,
        TranslatePipe,
        CardCodeComponent,
        CardScannerComponent,
        ConfirmComponent,
        IconComponent,
        SheetActionsComponent,
        SheetComponent
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './card-sheet.component.html'
})
export class CardSheetComponent {
    public readonly card = input<MembershipCard>();

    public readonly saved = output<MembershipCard>();
    public readonly deleted = output<void>();
    public readonly closed = output<void>();

    private readonly cardId = computed(() => this.card()?.id);

    protected readonly groups = CARD_SHOPS_BY_GROUP;
    protected readonly brands = CARD_SHOP_BRANDS;
    protected readonly limits = {
        name: MAX_CARD_NAME_LENGTH,
        code: MAX_CARD_CODE_LENGTH,
        details: MAX_CARD_DETAILS_LENGTH
    };

    protected readonly shop = this.field<CardShop>((card) => card?.shop ?? 'ah');
    protected readonly name = this.field((card) => card?.name ?? '');
    protected readonly code = this.field((card) => card?.code ?? '');
    protected readonly details = this.field((card) => card?.details ?? '');
    private readonly kept = this.field<CardFormat | undefined>((card) => card?.format);
    protected readonly format = computed(() =>
        cardFormatOf(this.code(), CARD_SHOP_BRANDS[this.shop()].format, this.kept())
    );

    protected readonly scanning = signal(false);
    protected readonly confirmingDelete = signal(false);
    protected readonly busy = signal(false);
    protected readonly entered = computed<MembershipCardInput>(() => ({
        shop: this.shop(),
        name: this.name(),
        format: this.format(),
        code: this.code(),
        details: this.details()
    }));

    protected readonly problem = computed(() => cardProblem(this.entered()));
    protected readonly drawn = computed(() => cleanCardCode(this.format(), this.code()));

    private readonly store = inject(MembershipCardStore);

    protected take({ format, code }: ReadCard): void {
        this.kept.set(format);
        this.code.set(code);
        this.scanning.set(false);
    }

    protected save(): void {
        this.busy.set(true);
        this.store
            .save(this.card()?.id, this.entered())
            .pipe(finalize(() => this.busy.set(false)))
            .subscribe((card) => this.saved.emit(card));
    }

    protected remove(id: number): void {
        this.busy.set(true);
        this.store
            .delete(id)
            .pipe(finalize(() => this.busy.set(false)))
            .subscribe(() => this.deleted.emit());
    }

    private field<T>(of: (card: MembershipCard | undefined) => T): WritableSignal<T> {
        return linkedSignal({ source: this.cardId, computation: () => untracked(() => of(this.card())) });
    }
}
