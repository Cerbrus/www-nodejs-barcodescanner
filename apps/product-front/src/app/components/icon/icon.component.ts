import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { IconName } from '../../icon-names';

@Component({
    selector: 'app-icon',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './icon.component.html',
    host: {
        class: 'material-symbols-outlined',
        translate: 'no',
        '[attr.aria-hidden]': 'label() ? null : true',
        '[attr.role]': "label() ? 'img' : null",
        '[attr.aria-label]': 'label() || null',
        '[class.filled]': 'filled()'
    }
})
export class IconComponent {
    public readonly name = input.required<IconName>();
    public readonly label = input<string>();
    public readonly filled = input(false);
}
