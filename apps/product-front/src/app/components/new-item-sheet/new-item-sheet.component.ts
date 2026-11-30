import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { CatalogItem } from '../../models';
import { NewItemFormComponent } from '../new-item-form/new-item-form.component';
import { SheetComponent } from '../sheet/sheet.component';

@Component({
    selector: 'app-new-item-sheet',
    standalone: true,
    imports: [TranslatePipe, NewItemFormComponent, SheetComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './new-item-sheet.component.html'
})
export class NewItemSheetComponent {
    public readonly initialName = input.required<string>();
    public readonly submitLabel = input.required<string>();

    public readonly created = output<CatalogItem>();
    public readonly cancelled = output<void>();
}
