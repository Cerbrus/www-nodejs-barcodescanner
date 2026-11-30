import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { CatalogItem } from '../../models';
import { IconComponent } from '../icon/icon.component';
import { IconPickerComponent } from '../icon-picker/icon-picker.component';
import { ItemIconComponent } from '../item-icon/item-icon.component';

@Component({
    selector: 'app-icon-choice',
    standalone: true,
    imports: [TranslatePipe, IconComponent, IconPickerComponent, ItemIconComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './icon-choice.component.html',
    styleUrl: './icon-choice.component.scss',
    host: { class: 'contents' }
})
export class IconChoiceComponent {
    public readonly item = input.required<Pick<CatalogItem, 'name' | 'icon' | 'emoji'>>();
    public readonly selected = input('');
    public readonly suggested = input<string>();

    public readonly picked = output<string>();

    protected readonly picking = signal(false);

    protected pick(icon: string): void {
        this.picking.set(false);
        this.picked.emit(icon);
    }
}
