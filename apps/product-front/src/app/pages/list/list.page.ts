import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

import { MAX_NOTE_LENGTH } from '@barcodescanner/shared';

import { ConfirmComponent } from '../../components/confirm/confirm.component';
import { IconComponent } from '../../components/icon/icon.component';
import { ItemTileComponent } from '../../components/item-tile/item-tile.component';
import { NewItemSheetComponent } from '../../components/new-item-sheet/new-item-sheet.component';
import { SearchFieldComponent } from '../../components/search-field/search-field.component';
import { SheetComponent } from '../../components/sheet/sheet.component';
import { ToBuyFlowComponent } from '../../components/to-buy-flow/to-buy-flow.component';
import { withNote } from '../../display-name';
import { CatalogItem, ListEntry } from '../../models';
import { hasExactName, matchesName } from '../../name-search';
import { ShoppingStore } from '../../services/shopping.store';

const MAX_SEARCH_RESULTS = 24;

interface SearchResult {
    key: string;
    item: CatalogItem;
    entry?: ListEntry;
}

@Component({
    selector: 'app-list-page',
    standalone: true,
    imports: [
        RouterLink,
        TranslatePipe,
        ConfirmComponent,
        ItemTileComponent,
        NewItemSheetComponent,
        SearchFieldComponent,
        SheetComponent,
        ToBuyFlowComponent,
        IconComponent
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './list.page.html'
})
export class ListPage {
    protected readonly maxNoteLength = MAX_NOTE_LENGTH;
    protected readonly store = inject(ShoppingStore);
    protected readonly search = signal('');

    protected readonly openEntryId = signal<string | undefined>(undefined);

    protected readonly creatingName = signal<string | undefined>(undefined);
    protected readonly confirmingRemove = signal(false);
    protected readonly entryNote = viewChild<ElementRef<HTMLInputElement>>('note');

    protected readonly canCreate = computed(() => {
        const term = this.search().trim();
        return term.length && !hasExactName(this.store.items(), term);
    });

    protected readonly openEntry = computed(() =>
        this.store.entries().find((entry) => entry.id === this.openEntryId())
    );

    protected readonly searchResults = computed(() => {
        const term = this.search().trim();
        if (!term) {
            return [];
        }

        const toBuy = this.store.toBuy();
        return this.store
            .items()
            .filter((item) => !item.draft && matchesName(item.name, term))
            .slice(0, MAX_SEARCH_RESULTS)
            .flatMap((item): Array<SearchResult> => {
                const lines = toBuy
                    .filter((entry) => entry.catalogItemId === item.id)
                    .sort((a, b) => a.note.localeCompare(b.note))
                    .map((entry) => ({ key: entry.id, item, entry }));

                return lines.some((line) => !line.entry.note) ? lines : [...lines, { key: `new-${item.id}`, item }];
            });
    });

    protected nameOf(entry: ListEntry): string {
        return withNote(entry.catalogItem.name, entry.note);
    }

    protected add(item: CatalogItem): void {
        this.search.set('');
        this.store.addItem(item).subscribe();
    }

    protected addAgain(entry: ListEntry): void {
        this.store.changeEntry(entry.id, { state: 'to_buy', quantity: 1 }).subscribe();
    }

    protected addOneMore(entry: ListEntry): void {
        this.search.set('');
        this.changeQuantity(entry, 1);
    }

    protected closeEntry(): void {
        this.confirmingRemove.set(false);
        this.openEntryId.set(undefined);
    }

    protected decrease(entry: ListEntry): void {
        if (entry.quantity <= 1) {
            this.closeEntry();
            this.store.checkOff(entry).subscribe();
        } else {
            this.changeQuantity(entry, -1);
        }
    }

    protected remove(entry: ListEntry): void {
        this.closeEntry();
        this.store.removeEntry(entry.id).subscribe();
    }

    protected changeQuantity(entry: ListEntry, delta: number): void {
        this.store.changeEntry(entry.id, { quantity: Math.max(1, entry.quantity + delta) }).subscribe();
    }

    protected saveNote(entry: ListEntry, note: string): void {
        if (note !== entry.note) {
            this.store.changeEntry(entry.id, { note }).subscribe();
        }
    }
}
