import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';

import { IconComponent } from '../icon/icon.component';

@Component({
    selector: 'app-disclosure',
    standalone: true,
    imports: [IconComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './disclosure.component.html',
    host: { class: 'contents' }
})
export class DisclosureComponent {
    public readonly open = model(false);
    public readonly buttonClass = input('');
}
