import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslatePipe } from '@ngx-translate/core';
import { filter, finalize, switchMap, tap } from 'rxjs';

import { MAX_NOTE_LENGTH, ProductSuggestion } from '@barcodescanner/shared';

import { CONNECTORS, sourceNames } from '../../connectors';
import { Barcode, CatalogItem } from '../../models';
import { ApiService } from '../../services/api.service';
import { EventsService } from '../../services/events.service';
import { ShoppingStore } from '../../services/shopping.store';
import { IconComponent } from '../icon/icon.component';
import { ItemAutocompleteComponent } from '../item-autocomplete/item-autocomplete.component';
import { NewItemFormComponent } from '../new-item-form/new-item-form.component';
import { SheetComponent } from '../sheet/sheet.component';

export type NamingOutcome = { kind: 'linked'; item: CatalogItem } | { kind: 'later' } | { kind: 'discarded' };

@Component({
    selector: 'app-naming-prompt',
    standalone: true,
    imports: [TranslatePipe, ItemAutocompleteComponent, NewItemFormComponent, SheetComponent, IconComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './naming-prompt.component.html',
    styleUrl: './naming-prompt.component.scss'
})
export class NamingPromptComponent {
    protected readonly maxNoteLength = MAX_NOTE_LENGTH;
    public readonly code = input.required<string>();
    public readonly collecting = input(false);
    public readonly closed = output<NamingOutcome>();

    protected readonly store = inject(ShoppingStore);
    protected readonly connectors = CONNECTORS;
    protected readonly barcode = signal<Barcode | undefined>(undefined);
    protected readonly search = signal('');
    protected readonly newName = signal<string | undefined>(undefined);
    protected readonly typedVariant = signal<string | undefined>(undefined);
    protected readonly variant = computed(
        () => this.typedVariant() ?? (this.search().trim() ? '' : (this.barcode()?.proposal?.note ?? ''))
    );

    protected readonly proposedItem = computed(() => {
        const id = this.barcode()?.proposal?.catalogItemId;
        return id ? this.store.itemById(id) : undefined;
    });

    protected readonly busy = signal(false);

    protected readonly suggestions = computed(() => this.barcode()?.suggestions ?? []);
    protected readonly lookingUp = signal(false);
    protected readonly failedSources = computed(() => sourceNames(this.barcode()?.lookupFailed));

    protected readonly lookupPending = computed(() => this.barcode() !== undefined && !this.barcode()?.suggestions);
    protected readonly suggestionText = computed(() =>
        this.suggestions()
            .map((suggestion) => `${suggestion.category ?? ''} ${suggestion.title}`)
            .join(' ')
    );

    protected readonly shopSectionId = computed(
        () => this.suggestions().find((suggestion) => suggestion.sectionId)?.sectionId
    );

    protected readonly newItemProposal = computed(() => {
        const proposal = this.barcode()?.proposal;
        return proposal && !proposal.catalogItemId && proposal.name === this.newName() ? proposal : undefined;
    });

    private readonly api = inject(ApiService);
    private readonly events = inject(EventsService);

    constructor() {
        effect(() => {
            const code = this.code();
            this.barcode.set(undefined);
            this.typedVariant.set(undefined);
            this.api
                .getBarcode(code)
                .pipe(tap((barcode) => this.barcode.set(barcode)))
                .subscribe();
        });

        this.events
            .on('barcode')
            .pipe(
                filter((event) => event.code === this.code()),
                switchMap(() => this.api.getBarcode(this.code())),
                tap((barcode) => this.barcode.set(barcode)),
                takeUntilDestroyed()
            )
            .subscribe();
    }

    protected lookUpAgain(): void {
        this.lookingUp.set(true);
        this.api
            .repeatLookup(this.code())
            .pipe(
                tap((barcode) => this.barcode.set(barcode)),
                finalize(() => this.lookingUp.set(false))
            )
            .subscribe();
    }

    protected useSuggestion(suggestion: ProductSuggestion): void {
        this.newName.set(undefined);
        this.search.set(suggestion.title);
    }

    protected createProposed(name: string): void {
        this.search.set('');
        this.newName.set(name);
    }

    protected choose(item: CatalogItem, variant = this.variant()): void {
        this.busy.set(true);
        this.store
            .mapBarcode(this.code(), item.id, variant.trim(), !this.store.linkOnly())
            .pipe(tap(() => this.closed.emit({ kind: 'linked', item })))
            .subscribe();
    }

    protected discard(): void {
        this.busy.set(true);
        this.api
            .discardBarcode(this.code())
            .pipe(
                switchMap(() => this.store.refreshListAndInbox()),
                tap(() => this.closed.emit({ kind: 'discarded' }))
            )
            .subscribe();
    }
}
