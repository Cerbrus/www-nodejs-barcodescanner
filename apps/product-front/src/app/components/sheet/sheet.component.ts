import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ElementRef,
    afterNextRender,
    inject,
    input,
    output,
    viewChild
} from '@angular/core';

let sheetCount = 0;

@Component({
    selector: 'app-sheet',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './sheet.component.html',
    host: { '(click)': 'closeOnBackdrop($event)' }
})
export class SheetComponent {
    public readonly full = input(false);
    public readonly heading = input.required<string>();

    public readonly closed = output<void>();

    protected readonly headingId = `sheet-heading-${++sheetCount}`;

    private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

    constructor() {
        afterNextRender(() => this.dialog().nativeElement.showModal());
        inject(DestroyRef).onDestroy(() => this.dialog().nativeElement.close());
    }

    protected closeOnBackdrop(event: MouseEvent): void {
        if (event.target === this.dialog().nativeElement) {
            this.closed.emit();
        }
    }
}
