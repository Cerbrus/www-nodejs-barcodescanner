import {
    ChangeDetectionStrategy,
    Component,
    computed,
    inject,
    input,
    linkedSignal,
    output,
    signal
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { finalize } from 'rxjs';

import {
    CARD_FORMATS,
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

import { CARD_SHOPS_BY_GROUP, CARD_SHOP_BRANDS } from '../../card-shops';
import { MembershipCardStore } from '../../services/membership-card.store';
import { CardCodeComponent } from '../card-code/card-code.component';
import { CardScannerComponent, ReadCard } from '../card-scanner/card-scanner.component';
import { ConfirmComponent } from '../confirm/confirm.component';
import { IconComponent } from '../icon/icon.component';
import { Segment, SegmentsComponent } from '../segments/segments.component';
import { SheetComponent } from '../sheet/sheet.component';
import { SheetActionsComponent } from '../sheet-actions/sheet-actions.component';

const FORMAT_SEGMENTS: ReadonlyArray<Segment<CardFormat>> = CARD_FORMATS.map((format) => ({
    value: format,
    label: `cards.format.${format}`
}));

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
        SegmentsComponent,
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

    protected readonly groups = CARD_SHOPS_BY_GROUP;
    protected readonly brands = CARD_SHOP_BRANDS;
    protected readonly formats = FORMAT_SEGMENTS;
    protected readonly limits = {
        name: MAX_CARD_NAME_LENGTH,
        code: MAX_CARD_CODE_LENGTH,
        details: MAX_CARD_DETAILS_LENGTH
    };

    protected readonly shop = linkedSignal<CardShop>(() => this.card()?.shop ?? 'ah');
    protected readonly name = linkedSignal(() => this.card()?.name ?? '');
    protected readonly format = linkedSignal<CardFormat>(() => this.card()?.format ?? CARD_SHOP_BRANDS.ah.format);
    protected readonly code = linkedSignal(() => this.card()?.code ?? '');
    protected readonly details = linkedSignal(() => this.card()?.details ?? '');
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

    protected useShop(shop: CardShop): void {
        this.shop.set(shop);
        if (!this.code().trim()) {
            this.format.set(CARD_SHOP_BRANDS[shop].format);
        }
    }

    protected take({ format, code }: ReadCard): void {
        this.format.set(format);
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
}
