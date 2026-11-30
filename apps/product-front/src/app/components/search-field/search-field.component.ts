import { ChangeDetectionStrategy, Component, ElementRef, input, model, output, viewChild } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { IconComponent } from '../icon/icon.component';

export interface Combobox {
    listId: string;
    expanded: boolean;
    activeId?: string;
}

@Component({
    selector: 'app-search-field',
    standalone: true,
    imports: [TranslatePipe, IconComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './search-field.component.html',
    host: { class: 'clearable block' }
})
export class SearchFieldComponent {
    public readonly text = model('');
    public readonly placeholder = input.required<string>();
    public readonly fieldId = input<string>();
    public readonly autocapitalize = input('off');
    public readonly combobox = input<Combobox>();

    public readonly fieldFocus = output<void>();
    public readonly fieldKeydown = output<KeyboardEvent>();

    private readonly field = viewChild.required<ElementRef<HTMLInputElement>>('field');

    protected clear(): void {
        this.text.set('');
        this.field().nativeElement.focus();
    }
}
