import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { IconName } from '../../icon-names';
import { Toast } from '../../services/toast.service';
import { IconComponent } from '../icon/icon.component';

@Component({
    selector: 'app-toast',
    standalone: true,
    imports: [IconComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './toast.component.html',
    styleUrl: './toast.component.scss',
    host: { class: 'toast', '[class]': 'kind()' }
})
export class ToastComponent {
    public readonly text = input.required<string>();
    public readonly kind = input<Toast['kind']>('ok');
    public readonly actionLabel = input<string>();
    public readonly actionIcon = input<IconName>();

    public readonly acted = output<void>();
}
