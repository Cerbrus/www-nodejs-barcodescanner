import { Directive, ElementRef, afterNextRender, booleanAttribute, inject, input } from '@angular/core';

@Directive({
    selector: '[appFocusOnShow]',
    standalone: true
})
export class FocusOnShowDirective {
    public readonly appFocusOnShow = input(true, { transform: booleanAttribute });

    constructor() {
        const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

        afterNextRender(() => {
            if (this.appFocusOnShow()) {
                element.focus();
            }
        });
    }
}
