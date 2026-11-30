import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

import { IconComponent } from '../icon/icon.component';

@Component({
    selector: 'app-back-link',
    standalone: true,
    imports: [RouterLink, TranslatePipe, IconComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './back-link.component.html',
    host: { class: 'contents' }
})
export class BackLinkComponent {
    public readonly path = input.required<string>();
    public readonly label = input.required<string>();
}
