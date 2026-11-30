import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { catchError, finalize, of, tap } from 'rxjs';

import { MAX_REMARK_TEXT_LENGTH, RemarkKind } from '@barcodescanner/shared';

import { REMARK_KIND_SEGMENTS } from '../../remark-kinds';
import { RemarkService } from '../../services/remark.service';
import { ToastService } from '../../services/toast.service';
import { IconComponent } from '../icon/icon.component';
import { SegmentsComponent } from '../segments/segments.component';
import { SheetComponent } from '../sheet/sheet.component';

@Component({
    selector: 'app-remark-sheet',
    standalone: true,
    imports: [FormsModule, TranslatePipe, SegmentsComponent, SheetComponent, IconComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './remark-sheet.component.html',
    styleUrl: './remark-sheet.component.scss'
})
export class RemarkSheetComponent {
    protected readonly maxTextLength = MAX_REMARK_TEXT_LENGTH;
    protected readonly remarks = inject(RemarkService);
    protected readonly kinds = REMARK_KIND_SEGMENTS;
    protected readonly kind = signal<RemarkKind>('wish');
    protected readonly text = signal('');
    protected readonly busy = signal(false);

    private readonly toasts = inject(ToastService);
    private readonly translate = inject(TranslateService);

    protected canSend(): boolean {
        return !this.busy() && this.text().trim() !== '';
    }

    protected onKey(event: KeyboardEvent): void {
        if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
            event.preventDefault();
            if (this.canSend()) {
                this.send();
            }
        }
    }

    protected close(): void {
        this.leave(!this.text().trim());
    }

    protected leave(clear: boolean): void {
        if (clear) {
            this.text.set('');
            this.kind.set('wish');
        }

        this.remarks.cancel();
    }

    protected send(): void {
        this.busy.set(true);
        this.remarks
            .send(this.kind(), this.text())
            .pipe(
                tap((delivery) => {
                    this.text.set('');
                    this.toasts.show({
                        kind: 'ok',
                        text: this.translate.instant(delivery === 'sent' ? 'remark.thanks' : 'remark.kept')
                    });
                }),
                catchError(() => of(undefined)),
                finalize(() => this.busy.set(false))
            )
            .subscribe();
    }
}
