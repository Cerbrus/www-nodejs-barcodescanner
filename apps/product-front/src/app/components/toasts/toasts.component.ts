import { ChangeDetectionStrategy, Component, ElementRef, effect, inject } from '@angular/core';

import { ToastService } from '../../services/toast.service';
import { ToastComponent } from '../toast/toast.component';

@Component({
    selector: 'app-toasts',
    standalone: true,
    imports: [ToastComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './toasts.component.html',
    styleUrl: './toasts.component.scss',
    host: { popover: 'manual', 'aria-live': 'polite' }
})
export class ToastsComponent {
    protected readonly toasts = inject(ToastService);

    private onTop = false;

    constructor() {
        const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

        effect(() => {
            const shown = this.toasts.toasts().length;
            if (!host.showPopover) {
                return;
            }
            if (this.onTop) {
                host.hidePopover();
            }
            if (shown) {
                host.showPopover();
            }
            this.onTop = shown > 0;
        });
    }
}
