import {
    ChangeDetectionStrategy,
    Component,
    computed,
    inject,
    input,
    linkedSignal,
    model,
    output,
    signal
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { productNameKey } from '@barcodescanner/shared';

import { CatalogItem } from '../../models';
import { hasExactName, matchesName } from '../../name-search';
import { ShoppingStore } from '../../services/shopping.store';
import { IconComponent } from '../icon/icon.component';
import { ItemIconComponent } from '../item-icon/item-icon.component';
import { SearchFieldComponent } from '../search-field/search-field.component';

const MAX_OPTIONS = 8;
const ARROW_STEPS: Record<string, number> = { ArrowDown: 1, ArrowUp: -1 };

let listCount = 0;

@Component({
    selector: 'app-item-autocomplete',
    standalone: true,
    imports: [TranslatePipe, ItemIconComponent, SearchFieldComponent, IconComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './item-autocomplete.component.html',
    styleUrl: './item-autocomplete.component.scss'
})
export class ItemAutocompleteComponent {
    public readonly text = model('');
    public readonly placeholder = input('');
    public readonly allowCreate = input(false);
    public readonly excludeId = input<number | undefined>(undefined);
    public readonly includeDrafts = input(false);

    public readonly picked = output<CatalogItem>();
    public readonly create = output<string>();

    protected readonly listId = `item-options-${++listCount}`;
    protected readonly focused = signal(false);
    protected readonly open = computed(() => this.focused() && this.text().trim().length > 0);

    protected readonly options = computed(() => {
        const term = this.text().trim();
        if (!term) {
            return [];
        }

        const key = productNameKey(term);
        return this.store
            .items()
            .filter(
                (item) =>
                    item.id !== this.excludeId() &&
                    (this.includeDrafts() || !item.draft) &&
                    matchesName(item.name, term)
            )
            .sort((a, b) => this.rank(a, key) - this.rank(b, key) || a.name.localeCompare(b.name))
            .slice(0, MAX_OPTIONS);
    });

    protected readonly canCreate = computed(() => {
        const term = this.text().trim();
        return this.allowCreate() && term.length && !hasExactName(this.store.items(), term);
    });

    protected readonly choiceCount = computed(() => this.options().length + (this.canCreate() ? 1 : 0));
    protected readonly active = linkedSignal({
        source: () => ({ text: this.text(), open: this.open() }),
        computation: () => 0
    });

    protected readonly activeId = computed(() =>
        this.open() && this.choiceCount() ? this.optionId(this.active()) : undefined
    );

    private readonly store = inject(ShoppingStore);

    protected pick(item: CatalogItem): void {
        this.focused.set(false);
        this.picked.emit(item);
    }

    protected onKey(event: KeyboardEvent): void {
        const step = ARROW_STEPS[event.key];
        if (event.key === 'Escape') {
            this.focused.set(false);
        } else if (step) {
            event.preventDefault();
            this.move(step);
        } else if (event.key === 'Enter') {
            event.preventDefault();
            this.pickActive();
        }
    }

    protected optionId(index: number): string {
        return `${this.listId}-${index}`;
    }

    protected createNew(): void {
        this.focused.set(false);
        this.create.emit(this.text().trim());
    }

    private pickActive(): void {
        const item = this.options()[this.active()];
        if (item) {
            this.pick(item);
        } else if (this.canCreate()) {
            this.createNew();
        }
    }

    private move(step: number): void {
        const count = this.choiceCount();
        if (count) {
            this.focused.set(true);
            this.active.update((index) => (index + step + count) % count);
        }
    }

    private rank(item: CatalogItem, key: string): number {
        const name = productNameKey(item.name);
        return name === key ? 0 : name.startsWith(key) ? 1 : 2;
    }
}
