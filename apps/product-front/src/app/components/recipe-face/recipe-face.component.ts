import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { IconName } from '../../icon-names';
import { CatalogItem } from '../../models';
import { IconComponent } from '../icon/icon.component';

export interface RecipeFaceIcon {
    id: number;
    mask?: string;
    sign: string;
}

export function recipeFaceIcons(items: Array<CatalogItem>, iconsUrl: string): Array<RecipeFaceIcon> {
    return items.map(({ id, name, icon, emoji }) => ({
        id,
        mask: icon ? `url("${iconsUrl}/${encodeURIComponent(icon)}.png")` : undefined,
        sign: emoji || name.charAt(0).toUpperCase()
    }));
}

@Component({
    selector: 'app-recipe-face',
    standalone: true,
    imports: [IconComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './recipe-face.component.html',
    styleUrl: './recipe-face.component.scss'
})
export class RecipeFaceComponent {
    public readonly name = input.required<string>();
    public readonly categoryIcon = input.required<IconName>();
    public readonly icons = input<Array<RecipeFaceIcon>>([]);
    public readonly picture = input<string>();
    public readonly faded = input(false);

    public readonly pictureFailed = output<void>();
}
