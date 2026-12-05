import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { FocusOnShowDirective } from '../../directives/focus-on-show.directive';
import { IconComponent } from '../icon/icon.component';

@Component({
    selector: 'app-confirm',
    standalone: true,
    imports: [TranslatePipe, FocusOnShowDirective, IconComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './confirm.component.html',
    host: { class: 'block' }
})
export class ConfirmComponent {
    public readonly question = input.required<string>();
    public readonly confirmLabel = input.required<string>();
    public readonly canConfirm = input(true);
    public readonly busy = input(false);
    public readonly focusOnShow = input(true);

    public readonly confirmed = output<void>();
    public readonly cancelled = output<void>();
}
