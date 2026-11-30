import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { FocusOnShowDirective } from '../../directives/focus-on-show.directive';
import { IconName } from '../../icon-names';
import { IconComponent } from '../icon/icon.component';

@Component({
    selector: 'app-sheet-actions',
    standalone: true,
    imports: [TranslatePipe, FocusOnShowDirective, IconComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './sheet-actions.component.html',
    host: { class: 'mt-4 flex gap-2' }
})
export class SheetActionsComponent {
    public readonly submitIcon = input.required<IconName>();
    public readonly submitLabel = input.required<string>();
    public readonly showLabel = input(false);
    public readonly submitDisabled = input(false);
    public readonly busy = input(false);
    public readonly focusSubmit = input(false);

    public readonly submitted = output<void>();
    public readonly cancelled = output<void>();
}
