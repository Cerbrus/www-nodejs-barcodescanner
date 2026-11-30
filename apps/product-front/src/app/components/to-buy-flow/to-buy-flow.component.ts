import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { ListEntry } from '../../models';
import { ShoppingStore } from '../../services/shopping.store';
import { ItemTileComponent } from '../item-tile/item-tile.component';

@Component({
    selector: 'app-to-buy-flow',
    standalone: true,
    imports: [TranslatePipe, ItemTileComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './to-buy-flow.component.html'
})
export class ToBuyFlowComponent {
    public readonly showDetails = input(false);

    public readonly details = output<ListEntry>();

    protected readonly store = inject(ShoppingStore);

    protected checkOff(entry: ListEntry): void {
        this.store.checkOff(entry).subscribe();
    }
}
